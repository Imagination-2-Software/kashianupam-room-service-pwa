-- Migration 0009: Deep RLS, Function & Cross-User Isolation Hardening
-- 1. Explicitly reject guest sessions inside staff helper functions
-- 2. Scope user-targeted notifications to target_user_id or hotel_admin
-- 3. Prevent actor_user_id / changed_by_id spoofing in audit_logs and request_status_history

CREATE OR REPLACE FUNCTION public.auth_has_role(
  target_hotel_id UUID,
  allowed_roles public.staff_role[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT public.is_guest_session()
    AND EXISTS (
      SELECT 1
      FROM public.hotel_users hu
      WHERE hu.user_id = auth.uid()
        AND hu.is_active = true
        AND (
          hu.role = 'super_admin'
          OR (hu.hotel_id = target_hotel_id AND hu.role = ANY(allowed_roles))
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.auth_is_hotel_staff(target_hotel_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT public.is_guest_session()
    AND EXISTS (
      SELECT 1
      FROM public.hotel_users hu
      WHERE hu.user_id = auth.uid()
        AND hu.is_active = true
        AND (hu.role = 'super_admin' OR hu.hotel_id = target_hotel_id)
    );
$$;

-- Scope user-targeted notifications so staff cannot read/modify another colleague's private notifications
DROP POLICY IF EXISTS notifications_select_staff ON public.notifications;
CREATE POLICY notifications_select_staff ON public.notifications
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    AND (
      target_user_id IS NULL
      OR target_user_id = auth.uid()
      OR public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
    )
  );

DROP POLICY IF EXISTS notifications_update_staff ON public.notifications;
CREATE POLICY notifications_update_staff ON public.notifications
  FOR UPDATE USING (
    public.auth_is_hotel_staff(hotel_id)
    AND (
      target_user_id IS NULL
      OR target_user_id = auth.uid()
      OR public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
    )
  )
  WITH CHECK (
    public.auth_is_hotel_staff(hotel_id)
  );

-- Prevent actor spoofing in audit_logs and request_status_history
DROP POLICY IF EXISTS audit_logs_insert_staff ON public.audit_logs;
CREATE POLICY audit_logs_insert_staff ON public.audit_logs
  FOR INSERT WITH CHECK (
    public.auth_is_hotel_staff(hotel_id)
    AND (actor_user_id IS NULL OR actor_user_id = auth.uid())
  );

DROP POLICY IF EXISTS status_history_insert_staff ON public.request_status_history;
CREATE POLICY status_history_insert_staff ON public.request_status_history
  FOR INSERT WITH CHECK (
    public.auth_is_hotel_staff(hotel_id)
    AND changed_by_type = 'staff'
    AND (changed_by_id IS NULL OR changed_by_id = auth.uid())
  );
