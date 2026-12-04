-- Migration 0006: Role Management & Privileged Field Hardening
-- Ensures roles are assigned exclusively through trusted server-side logic (service_role / admin-staff)
-- and prevents unauthorized modification of privileged fields via PostgREST.

-- 1. Make hotel_users read-only for authenticated clients; all role writes must go through admin-staff Edge Function
DROP POLICY IF EXISTS hotel_users_manage_admin ON public.hotel_users;
REVOKE INSERT, UPDATE, DELETE ON public.hotel_users FROM anon, authenticated;

-- 2. Protect user_profiles immutable fields (id, email) from client-side tampering
CREATE OR REPLACE FUNCTION public.protect_user_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Cannot modify immutable profile fields (id, email)';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_profile_fields ON public.user_profiles;
CREATE TRIGGER trg_protect_user_profile_fields
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_user_profile_fields();

-- 3. Protect privileged room fields (hotel_id, active_token_version, current_stay_id)
CREATE OR REPLACE FUNCTION public.protect_room_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF NEW.hotel_id IS DISTINCT FROM OLD.hotel_id
       OR NEW.active_token_version IS DISTINCT FROM OLD.active_token_version
       OR NEW.current_stay_id IS DISTINCT FROM OLD.current_stay_id THEN
      RAISE EXCEPTION 'Privileged room security fields can only be modified by server-side functions';
    END IF;

    IF NEW.is_active IS DISTINCT FROM OLD.is_active
       AND NOT public.auth_has_role(OLD.hotel_id, ARRAY['hotel_admin']::public.staff_role[]) THEN
      RAISE EXCEPTION 'Only hotel administrators can activate or deactivate rooms';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_room_privileged_fields ON public.rooms;
CREATE TRIGGER trg_protect_room_privileged_fields
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.protect_room_privileged_fields();

-- 4. Protect immutable ownership & financial fields on service_requests and food_orders
CREATE OR REPLACE FUNCTION public.protect_order_and_request_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF NEW.hotel_id IS DISTINCT FROM OLD.hotel_id
       OR NEW.room_id IS DISTINCT FROM OLD.room_id
       OR NEW.stay_id IS DISTINCT FROM OLD.stay_id THEN
      RAISE EXCEPTION 'Cannot modify immutable ownership fields (hotel_id, room_id, stay_id)';
    END IF;

    IF TG_TABLE_NAME = 'food_orders' THEN
      IF NEW.subtotal IS DISTINCT FROM OLD.subtotal
         OR NEW.payment_mode IS DISTINCT FROM OLD.payment_mode THEN
        RAISE EXCEPTION 'Cannot modify server-calculated subtotal or payment_mode';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_service_request_fields ON public.service_requests;
CREATE TRIGGER trg_protect_service_request_fields
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.protect_order_and_request_immutable_fields();

DROP TRIGGER IF EXISTS trg_protect_food_order_fields ON public.food_orders;
CREATE TRIGGER trg_protect_food_order_fields
  BEFORE UPDATE ON public.food_orders
  FOR EACH ROW EXECUTE FUNCTION public.protect_order_and_request_immutable_fields();
