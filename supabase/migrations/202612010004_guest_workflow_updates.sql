-- Migration 0004: Final Guest Experience & Request Workflow Updates
-- Adds hotel-level QR tokens, acknowledged status, mandatory rejection_reason,
-- dynamic service input_schema/details_json, and guest status history RLS.

-- 1. Add 'acknowledged' to status enums
ALTER TYPE public.service_request_status ADD VALUE IF NOT EXISTS 'acknowledged' AFTER 'submitted';
ALTER TYPE public.food_order_status ADD VALUE IF NOT EXISTS 'acknowledged' AFTER 'submitted';

-- 2. Add hotel-level QR token columns to hotels
ALTER TABLE public.hotels
  ADD COLUMN IF NOT EXISTS qr_token_hash TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS qr_token_ciphertext TEXT;

-- 3. Add dynamic input schema to services & dynamic details to request items
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS input_schema JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.service_request_items
  ADD COLUMN IF NOT EXISTS details_json JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Add rejection_reason to service_requests and food_orders
ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

ALTER TABLE public.food_orders
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- 5. Allow guests to read status timeline (request_status_history) for their own room & stay
DROP POLICY IF EXISTS status_history_select_guest ON public.request_status_history;
CREATE POLICY status_history_select_guest ON public.request_status_history
  FOR SELECT USING (
    public.is_guest_session()
    AND hotel_id = public.guest_hotel_id()
    AND (
      (entity_type = 'service_request' AND EXISTS (
        SELECT 1 FROM public.service_requests sr
        WHERE sr.id = request_status_history.entity_id
          AND sr.room_id = public.guest_room_id()
          AND sr.stay_id = public.guest_stay_id()
      ))
      OR
      (entity_type = 'food_order' AND EXISTS (
        SELECT 1 FROM public.food_orders fo
        WHERE fo.id = request_status_history.entity_id
          AND fo.room_id = public.guest_room_id()
          AND fo.stay_id = public.guest_stay_id()
      ))
    )
  );
