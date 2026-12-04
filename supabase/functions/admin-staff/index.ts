import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import { enforceRateLimit } from '../_shared/rateLimit.ts';
import { PayloadTooLargeError, parseBoundedJson } from '../_shared/requestGuard.ts';
import { getAuthenticatedStaffUser, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { getStaffRoleForHotel, isValidUuid } from '../_shared/validators.ts';

const ALLOWED_ASSIGNABLE_ROLES = [
  'hotel_admin',
  'receptionist',
  'housekeeping_staff',
  'restaurant_staff',
] as const;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await getAuthenticatedStaffUser(req);
    if (!caller) return errorResponse('Unauthorized', 401);

    const admin = getSupabaseAdmin();
    const allowed = await enforceRateLimit(admin, `admin_staff:${caller.id}`, 20, 60, true);
    if (!allowed) {
      return errorResponse('Rate limit exceeded for staff management', 429);
    }

    const body = await parseBoundedJson(req);
    const hotelId = body?.hotelId;

    if (!isValidUuid(hotelId)) return errorResponse('Valid hotelId UUID is required', 400);

    const callerRole = await getStaffRoleForHotel(admin, caller.id, hotelId);

    if (!callerRole || !['super_admin', 'hotel_admin'].includes(callerRole)) {
      return errorResponse('Only hotel administrators can manage staff accounts', 403);
    }

    if (req.method === 'POST') {
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
      const phone = typeof body?.phone === 'string' ? body.phone.trim() || null : null;
      const role = body?.role;

      if (!email || !password || password.length < 8 || !fullName) {
        return errorResponse('Valid fullName, email, and password (8+ chars) are required', 400);
      }

      if (!ALLOWED_ASSIGNABLE_ROLES.includes(role)) {
        return errorResponse('Invalid staff role', 400);
      }

      const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      if (authErr || !createdAuth.user) {
        return errorResponse(authErr?.message ?? 'Failed to create staff auth user', 400);
      }

      const newUserId = createdAuth.user.id;

      await admin.from('user_profiles').upsert({
        id: newUserId,
        full_name: fullName,
        email,
        phone,
      });

      const { data: hotelUser, error: huErr } = await admin
        .from('hotel_users')
        .insert({
          hotel_id: hotelId,
          user_id: newUserId,
          role,
          is_active: true,
        })
        .select('*, user_profiles(*)')
        .single();

      if (huErr) {
        return errorResponse('Created auth user but failed to assign hotel role', 500);
      }

      await admin.from('audit_logs').insert({
        hotel_id: hotelId,
        actor_user_id: caller.id,
        action: 'staff_created',
        entity_type: 'hotel_user',
        entity_id: hotelUser.id,
        metadata: { email, role },
      });

      return jsonResponse({ staff: hotelUser }, 201);
    }

    if (req.method === 'PATCH') {
      const hotelUserId = body?.hotelUserId;
      if (!isValidUuid(hotelUserId)) return errorResponse('Valid hotelUserId UUID is required', 400);

      const { data: targetRow, error: targetErr } = await admin
        .from('hotel_users')
        .select('id, user_id, role, hotel_id')
        .eq('id', hotelUserId)
        .eq('hotel_id', hotelId)
        .maybeSingle();

      if (targetErr || !targetRow) {
        return errorResponse('Staff record not found in this hotel', 404);
      }

      if (targetRow.role === 'super_admin' && callerRole !== 'super_admin') {
        return errorResponse('Cannot modify a super administrator account', 403);
      }

      if (targetRow.user_id === caller.id && body?.isActive === false) {
        return errorResponse('You cannot deactivate your own account', 400);
      }

      const updates: Record<string, unknown> = {};
      if (typeof body?.isActive === 'boolean') updates.is_active = body.isActive;
      if (body?.role && ALLOWED_ASSIGNABLE_ROLES.includes(body.role)) {
        updates.role = body.role;
      }

      if (Object.keys(updates).length === 0) {
        return errorResponse('No valid updates provided', 400);
      }

      const { data: updated, error: updErr } = await admin
        .from('hotel_users')
        .update(updates)
        .eq('id', hotelUserId)
        .eq('hotel_id', hotelId)
        .select('*, user_profiles(*)')
        .single();

      if (updErr || !updated) {
        return errorResponse('Staff record not found', 404);
      }

      await admin.from('audit_logs').insert({
        hotel_id: hotelId,
        actor_user_id: caller.id,
        action: 'staff_updated',
        entity_type: 'hotel_user',
        entity_id: hotelUserId,
        metadata: updates,
      });

      return jsonResponse({ staff: updated });
    }

    return errorResponse('Method not allowed', 405);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return errorResponse(err.message, 413);
    }
    console.error('admin-staff error:', err);
    return errorResponse('Internal server error', 500);
  }
});
