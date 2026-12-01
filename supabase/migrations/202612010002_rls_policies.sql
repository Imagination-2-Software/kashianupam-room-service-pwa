-- SmartStay Row-Level Security (RLS) & Storage Policies
-- Enforces strict multi-tenant isolation (hotel_id), room-level guest isolation, and staff RBAC.

-- ============================================================================
-- SCHEMA & TABLE PRIVILEGES (RLS enforces row-level access on top of these)
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- SECURITY DEFINER HELPERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_guest_session()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE((auth.jwt() ->> 'type') = 'guest_room_session', false);
$$;

CREATE OR REPLACE FUNCTION public.guest_hotel_id()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(auth.jwt() ->> 'hotel_id', '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.guest_room_id()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(auth.jwt() ->> 'room_id', '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.guest_stay_id()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(auth.jwt() ->> 'stay_id', '')::uuid;
$$;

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
  SELECT EXISTS (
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
  SELECT EXISTS (
    SELECT 1
    FROM public.hotel_users hu
    WHERE hu.user_id = auth.uid()
      AND hu.is_active = true
      AND (hu.role = 'super_admin' OR hu.hotel_id = target_hotel_id)
  );
$$;

-- Sliding-window rate limiter RPC for Edge Functions (service_role only)
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key TEXT,
  p_max_requests INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_cutoff TIMESTAMPTZ := now() - make_interval(secs => p_window_seconds);
BEGIN
  DELETE FROM public.rate_limit_events
  WHERE bucket_key = p_bucket_key AND created_at < v_cutoff;

  SELECT COUNT(*) INTO v_count
  FROM public.rate_limit_events
  WHERE bucket_key = p_bucket_key AND created_at >= v_cutoff;

  IF v_count >= p_max_requests THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_events (bucket_key) VALUES (p_bucket_key);
  RETURN true;
END;
$$;

-- ============================================================================
-- HOTELS & SETTINGS
-- ============================================================================

CREATE POLICY hotels_select_staff_or_guest ON public.hotels
  FOR SELECT USING (
    public.auth_is_hotel_staff(id)
    OR (public.is_guest_session() AND id = public.guest_hotel_id() AND is_active = true)
  );

CREATE POLICY hotels_update_admin ON public.hotels
  FOR UPDATE USING (
    public.auth_has_role(id, ARRAY['hotel_admin']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(id, ARRAY['hotel_admin']::public.staff_role[])
  );

CREATE POLICY hotel_settings_select ON public.hotel_settings
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    OR (public.is_guest_session() AND hotel_id = public.guest_hotel_id())
  );

CREATE POLICY hotel_settings_manage ON public.hotel_settings
  FOR ALL USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

-- ============================================================================
-- USER PROFILES & HOTEL USERS
-- ============================================================================

CREATE POLICY user_profiles_select_self_or_colleague ON public.user_profiles
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.hotel_users hu_me
      JOIN public.hotel_users hu_target ON hu_me.hotel_id = hu_target.hotel_id
      WHERE hu_me.user_id = auth.uid()
        AND hu_me.is_active = true
        AND hu_target.user_id = user_profiles.id
    )
  );

CREATE POLICY user_profiles_update_self ON public.user_profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY hotel_users_select_self ON public.hotel_users
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY hotel_users_select_staff ON public.hotel_users
  FOR SELECT USING (public.auth_is_hotel_staff(hotel_id));

CREATE POLICY hotel_users_manage_admin ON public.hotel_users
  FOR ALL USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

-- ============================================================================
-- ROOMS & TOKENS
-- ============================================================================

CREATE POLICY rooms_select_staff_or_own_guest ON public.rooms
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    OR (
      public.is_guest_session()
      AND hotel_id = public.guest_hotel_id()
      AND id = public.guest_room_id()
      AND is_active = true
    )
  );

CREATE POLICY rooms_manage_admin ON public.rooms
  FOR INSERT WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

CREATE POLICY rooms_update_staff ON public.rooms
  FOR UPDATE USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'housekeeping_staff']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'housekeeping_staff']::public.staff_role[])
  );

CREATE POLICY rooms_delete_admin ON public.rooms
  FOR DELETE USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

-- room_access_tokens: never readable by guests; only admins/receptionists can view metadata
CREATE POLICY room_tokens_select_staff ON public.room_access_tokens
  FOR SELECT USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist']::public.staff_role[])
  );

-- ============================================================================
-- SERVICE CATALOG
-- ============================================================================

CREATE POLICY service_categories_select ON public.service_categories
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    OR (public.is_guest_session() AND hotel_id = public.guest_hotel_id() AND is_active = true)
  );

CREATE POLICY service_categories_manage ON public.service_categories
  FOR ALL USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

CREATE POLICY services_select ON public.services
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    OR (public.is_guest_session() AND hotel_id = public.guest_hotel_id() AND is_active = true)
  );

CREATE POLICY services_manage ON public.services
  FOR ALL USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

-- ============================================================================
-- SERVICE REQUESTS & ITEMS
-- ============================================================================

CREATE POLICY service_requests_select ON public.service_requests
  FOR SELECT USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'housekeeping_staff']::public.staff_role[])
    OR (
      public.is_guest_session()
      AND hotel_id = public.guest_hotel_id()
      AND room_id = public.guest_room_id()
      AND stay_id = public.guest_stay_id()
    )
  );

CREATE POLICY service_requests_update_staff ON public.service_requests
  FOR UPDATE USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'housekeeping_staff']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'housekeeping_staff']::public.staff_role[])
  );

CREATE POLICY service_request_items_select ON public.service_request_items
  FOR SELECT USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'housekeeping_staff']::public.staff_role[])
    OR (
      public.is_guest_session()
      AND hotel_id = public.guest_hotel_id()
      AND EXISTS (
        SELECT 1 FROM public.service_requests sr
        WHERE sr.id = service_request_items.service_request_id
          AND sr.room_id = public.guest_room_id()
          AND sr.stay_id = public.guest_stay_id()
      )
    )
  );

-- ============================================================================
-- FOOD MENU & ORDERS
-- ============================================================================

CREATE POLICY food_categories_select ON public.food_categories
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    OR (public.is_guest_session() AND hotel_id = public.guest_hotel_id() AND is_active = true)
  );

CREATE POLICY food_categories_manage ON public.food_categories
  FOR ALL USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'restaurant_staff']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'restaurant_staff']::public.staff_role[])
  );

CREATE POLICY food_items_select ON public.food_items
  FOR SELECT USING (
    public.auth_is_hotel_staff(hotel_id)
    OR (public.is_guest_session() AND hotel_id = public.guest_hotel_id() AND is_visible = true)
  );

CREATE POLICY food_items_manage ON public.food_items
  FOR ALL USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'restaurant_staff']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'restaurant_staff']::public.staff_role[])
  );

CREATE POLICY food_orders_select ON public.food_orders
  FOR SELECT USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'restaurant_staff']::public.staff_role[])
    OR (
      public.is_guest_session()
      AND hotel_id = public.guest_hotel_id()
      AND room_id = public.guest_room_id()
      AND stay_id = public.guest_stay_id()
    )
  );

CREATE POLICY food_orders_update_staff ON public.food_orders
  FOR UPDATE USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'restaurant_staff']::public.staff_role[])
  )
  WITH CHECK (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'restaurant_staff']::public.staff_role[])
  );

CREATE POLICY food_order_items_select ON public.food_order_items
  FOR SELECT USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin', 'receptionist', 'restaurant_staff']::public.staff_role[])
    OR (
      public.is_guest_session()
      AND hotel_id = public.guest_hotel_id()
      AND EXISTS (
        SELECT 1 FROM public.food_orders fo
        WHERE fo.id = food_order_items.food_order_id
          AND fo.room_id = public.guest_room_id()
          AND fo.stay_id = public.guest_stay_id()
      )
    )
  );

-- ============================================================================
-- HISTORY, NOTIFICATIONS & AUDIT LOGS
-- ============================================================================

CREATE POLICY status_history_select_staff ON public.request_status_history
  FOR SELECT USING (public.auth_is_hotel_staff(hotel_id));

CREATE POLICY status_history_insert_staff ON public.request_status_history
  FOR INSERT WITH CHECK (public.auth_is_hotel_staff(hotel_id));

CREATE POLICY notifications_select_staff ON public.notifications
  FOR SELECT USING (public.auth_is_hotel_staff(hotel_id));

CREATE POLICY notifications_update_staff ON public.notifications
  FOR UPDATE USING (public.auth_is_hotel_staff(hotel_id))
  WITH CHECK (public.auth_is_hotel_staff(hotel_id));

CREATE POLICY audit_logs_select_admin ON public.audit_logs
  FOR SELECT USING (
    public.auth_has_role(hotel_id, ARRAY['hotel_admin']::public.staff_role[])
  );

CREATE POLICY audit_logs_insert_staff ON public.audit_logs
  FOR INSERT WITH CHECK (public.auth_is_hotel_staff(hotel_id));

-- ============================================================================
-- STORAGE BUCKETS
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('hotel-assets', 'hotel-assets', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('food-images', 'food-images', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_public_read ON storage.objects
  FOR SELECT USING (bucket_id IN ('hotel-assets', 'food-images'));

CREATE POLICY storage_staff_insert ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('hotel-assets', 'food-images')
    AND auth.role() = 'authenticated'
  );

CREATE POLICY storage_staff_delete ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('hotel-assets', 'food-images')
    AND auth.role() = 'authenticated'
  );
