import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { supabase } from '@/shared/lib/supabaseClient';
import { staffCreateSchema } from '@/shared/lib/validators';
import type { StaffRole } from '@/shared/types/domain';

type StaffCreateValues = z.infer<typeof staffCreateSchema>;

interface StaffRow {
  id: string;
  hotel_id: string;
  user_id: string;
  role: StaffRole;
  is_active: boolean;
  user_profiles: {
    full_name: string;
    email: string;
    phone: string | null;
  };
}

const ASSIGNABLE_ROLES: StaffRole[] = [
  'hotel_admin',
  'receptionist',
  'housekeeping_staff',
  'restaurant_staff',
];

export function AdminStaffPage() {
  const { activeHotelId, session } = useAdminAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StaffCreateValues>({
    resolver: zodResolver(staffCreateSchema),
    defaultValues: { role: 'receptionist' },
  });

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['admin-staff', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hotel_users')
        .select('id, hotel_id, user_id, role, is_active, user_profiles(full_name, email, phone)')
        .eq('hotel_id', activeHotelId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as StaffRow[];
    },
  });

  const createStaff = useMutation({
    mutationFn: async (values: StaffCreateValues) => {
      setErrorMsg(null);
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-staff`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({
          hotelId: activeHotelId,
          fullName: values.full_name,
          email: values.email,
          password: values.password,
          role: values.role,
          phone: values.phone || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create staff member');
      return data;
    },
    onSuccess: async () => {
      reset();
      setShowModal(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-staff', activeHotelId] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const updateStaff = useMutation({
    mutationFn: async (payload: { hotelUserId: string; role?: StaffRole; isActive?: boolean }) => {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-staff`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({ hotelId: activeHotelId, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update staff');
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-staff', activeHotelId] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Staff &amp; Role Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create staff accounts and enforce role-based access control across departments.
          </p>
        </div>

        <button
          onClick={() => {
            setErrorMsg(null);
            setShowModal(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <UserPlus className="h-4 w-4" />
          Add Staff Member
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading staff directory...</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Staff Member</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {member.user_profiles?.full_name}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{member.user_profiles?.email}</td>
                    <td className="px-5 py-3.5">
                      {member.role === 'super_admin' ? (
                        <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
                          Super Admin
                        </span>
                      ) : (
                        <select
                          value={member.role}
                          onChange={(e) =>
                            updateStaff.mutate({
                              hotelUserId: member.id,
                              role: e.target.value as StaffRole,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium capitalize text-slate-700"
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          member.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {member.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {member.role !== 'super_admin' && (
                        <button
                          onClick={() => {
                            const actionLabel = member.is_active ? 'Deactivate' : 'Activate';
                            if (
                              !member.is_active ||
                              window.confirm(
                                `${actionLabel} staff account for ${member.user_profiles?.full_name}?`
                              )
                            ) {
                              updateStaff.mutate({
                                hotelUserId: member.id,
                                isActive: !member.is_active,
                              });
                            }
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          {member.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">Create Staff Account</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit((vals) => createStaff.mutate(vals))}
              className="mt-4 space-y-4"
            >
              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
                <input
                  {...register('full_name')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.full_name && (
                  <p className="mt-1 text-xs text-rose-600">{errors.full_name.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                <input
                  type="email"
                  {...register('email')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Temporary Password
                </label>
                <input
                  type="password"
                  {...register('password')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Role</label>
                  <select
                    {...register('role')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {ASSIGNABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
                  <input
                    {...register('phone')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createStaff.isPending}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  {createStaff.isPending ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
