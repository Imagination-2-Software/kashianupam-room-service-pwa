-- Migration 0005: Broken Access Control Hardening (Deny-by-Default)
-- 1. Restrict Storage bucket writes/deletes to authorized hotel staff (excluding Guest JWTs)
-- 2. Revoke unnecessary anon/authenticated privileges on internal/audit tables

-- Revoke direct table access to internal rate-limit and audit tables
REVOKE ALL ON public.rate_limit_events FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon;
REVOKE SELECT ON public.audit_logs, public.notifications, public.room_access_tokens, public.hotel_users, public.user_profiles FROM anon;
REVOKE SELECT ON public.service_requests, public.service_request_items, public.food_orders, public.food_order_items FROM anon;

-- Replace overly broad storage policies that allowed any 'authenticated' JWT (including guests)
DROP POLICY IF EXISTS storage_staff_insert ON storage.objects;
DROP POLICY IF EXISTS storage_staff_delete ON storage.objects;

CREATE POLICY storage_staff_insert ON storage.objects
  FOR INSERT WITH CHECK (
    NOT public.is_guest_session()
    AND (
      (
        bucket_id = 'hotel-assets'
        AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        AND public.auth_has_role(
          ((storage.foldername(name))[1])::uuid,
          ARRAY['hotel_admin']::public.staff_role[]
        )
      )
      OR (
        bucket_id = 'food-images'
        AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        AND public.auth_has_role(
          ((storage.foldername(name))[1])::uuid,
          ARRAY['hotel_admin', 'restaurant_staff']::public.staff_role[]
        )
      )
    )
  );

CREATE POLICY storage_staff_delete ON storage.objects
  FOR DELETE USING (
    NOT public.is_guest_session()
    AND (
      (
        bucket_id = 'hotel-assets'
        AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        AND public.auth_has_role(
          ((storage.foldername(name))[1])::uuid,
          ARRAY['hotel_admin']::public.staff_role[]
        )
      )
      OR (
        bucket_id = 'food-images'
        AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        AND public.auth_has_role(
          ((storage.foldername(name))[1])::uuid,
          ARRAY['hotel_admin', 'restaurant_staff']::public.staff_role[]
        )
      )
    )
  );
