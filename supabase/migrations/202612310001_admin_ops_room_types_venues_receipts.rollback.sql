-- ============================================================================
-- Rollback Script for 202612310001_admin_ops_room_types_venues_receipts.sql
-- Safe rollback preserving all core rooms, requests, and orders data.
-- ============================================================================

DROP POLICY IF EXISTS staff_manage_own_receipts ON public.notification_receipts;
DROP POLICY IF EXISTS staff_manage_hotel_venues ON public.hotel_venues;
DROP POLICY IF EXISTS staff_manage_room_types ON public.room_types;

DROP TABLE IF EXISTS public.notification_receipts;
DROP TABLE IF EXISTS public.hotel_venues;

ALTER TABLE public.rooms DROP COLUMN IF EXISTS room_type_id;
DROP TABLE IF EXISTS public.room_types;

DROP INDEX IF EXISTS idx_service_requests_client_idemp;
ALTER TABLE public.service_requests
  DROP COLUMN IF EXISTS client_request_id,
  DROP COLUMN IF EXISTS completed_at,
  DROP COLUMN IF EXISTS acknowledged_at;
