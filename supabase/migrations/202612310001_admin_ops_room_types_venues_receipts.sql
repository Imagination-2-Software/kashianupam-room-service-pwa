-- ============================================================================
-- Migration: 202612310001_admin_ops_room_types_venues_receipts.sql
-- Adds: room_types, hotel_venues, notification_receipts,
--       rooms.room_type_id, service_requests timestamps & idempotency key
-- Uses existing auth_has_role / auth_is_hotel_staff & set_updated_at() helpers.
-- ============================================================================

-- 1. Room Types Table
CREATE TABLE IF NOT EXISTS public.room_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  short_description TEXT,
  detailed_description TEXT,
  cover_image_url TEXT,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_adults INTEGER CHECK (max_adults IS NULL OR max_adults >= 0),
  max_children INTEGER CHECK (max_children IS NULL OR max_children >= 0),
  max_occupancy INTEGER CHECK (max_occupancy IS NULL OR max_occupancy >= 0),
  bed_type TEXT,
  room_area NUMERIC(10, 2) CHECK (room_area IS NULL OR room_area >= 0),
  area_unit TEXT NOT NULL DEFAULT 'sq ft',
  is_ac BOOLEAN NOT NULL DEFAULT true,
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  base_price NUMERIC(10, 2) CHECK (base_price IS NULL OR base_price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_guest_visible BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_room_types_hotel_name_norm
  ON public.room_types (hotel_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_room_types_hotel_active_order
  ON public.room_types (hotel_id, is_active, display_order);

DROP TRIGGER IF EXISTS trg_room_types_updated_at ON public.room_types;
CREATE TRIGGER trg_room_types_updated_at
  BEFORE UPDATE ON public.room_types
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS room_type_id UUID REFERENCES public.room_types(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_rooms_room_type_id
  ON public.rooms (room_type_id);

-- Safely map existing distinct rooms.room_type values into room_types
INSERT INTO public.room_types (hotel_id, name, is_active, is_guest_visible, display_order)
SELECT DISTINCT r.hotel_id, trim(r.room_type), true, true, 0
FROM public.rooms r
WHERE trim(coalesce(r.room_type, '')) <> ''
ON CONFLICT (hotel_id, lower(trim(name))) DO NOTHING;

UPDATE public.rooms r
SET room_type_id = rt.id
FROM public.room_types rt
WHERE r.hotel_id = rt.hotel_id
  AND lower(trim(r.room_type)) = lower(trim(rt.name))
  AND r.room_type_id IS NULL;

-- 2. Hotel Venues & Facilities Table
CREATE TABLE IF NOT EXISTS public.hotel_venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  cover_image_url TEXT,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT,
  location_floor TEXT,
  seating_capacity INTEGER CHECK (seating_capacity IS NULL OR seating_capacity >= 0),
  max_guest_capacity INTEGER CHECK (max_guest_capacity IS NULL OR max_guest_capacity >= 0),
  standing_capacity INTEGER CHECK (standing_capacity IS NULL OR standing_capacity >= 0),
  total_area NUMERIC(10, 2) CHECK (total_area IS NULL OR total_area >= 0),
  covered_area NUMERIC(10, 2) CHECK (covered_area IS NULL OR covered_area >= 0),
  open_area NUMERIC(10, 2) CHECK (open_area IS NULL OR open_area >= 0),
  area_unit TEXT NOT NULL DEFAULT 'sq ft',
  setting_type TEXT CHECK (setting_type IS NULL OR setting_type IN ('indoor', 'outdoor', 'semi_covered')),
  is_ac BOOLEAN,
  opening_time TIME,
  closing_time TIME,
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  optional_pricing NUMERIC(10, 2) CHECK (optional_pricing IS NULL OR optional_pricing >= 0),
  additional_notes TEXT,
  banquet_layouts JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT false,
  is_guest_visible BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_venue_covered_area CHECK (
    covered_area IS NULL OR total_area IS NULL OR covered_area <= total_area
  ),
  CONSTRAINT chk_venue_seating_cap CHECK (
    seating_capacity IS NULL OR max_guest_capacity IS NULL OR seating_capacity <= max_guest_capacity
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_hotel_venues_hotel_name_norm
  ON public.hotel_venues (hotel_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_hotel_venues_hotel_active_order
  ON public.hotel_venues (hotel_id, is_active, display_order);

DROP TRIGGER IF EXISTS trg_hotel_venues_updated_at ON public.hotel_venues;
CREATE TRIGGER trg_hotel_venues_updated_at
  BEFORE UPDATE ON public.hotel_venues
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Idempotent initial venue records (unknown details kept NULL & inactive/draft until verified)
INSERT INTO public.hotel_venues (hotel_id, name, category, is_active, is_guest_visible, display_order)
SELECT h.id, v.name, v.category, false, false, v.ord
FROM public.hotels h
CROSS JOIN (
  VALUES
    ('Sunroof', 'Facility', 1),
    ('Rooftop Café', 'Dining Venue', 2),
    ('Small Banquet Hall', 'Banquet Hall', 3),
    ('Large Banquet Hall', 'Banquet Hall', 4)
) AS v(name, category, ord)
ON CONFLICT (hotel_id, lower(trim(name))) DO NOTHING;

-- 3. Per-Staff Notification Receipts (Persistent Read & Dismiss State)
CREATE TABLE IF NOT EXISTS public.notification_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notif_receipts_user_hotel
  ON public.notification_receipts (user_id, hotel_id);

-- 4. Service Requests Timestamps & Idempotency
ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS client_request_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_service_requests_client_idemp
  ON public.service_requests (hotel_id, room_id, client_request_id)
  WHERE client_request_id IS NOT NULL;

-- 5. Table Grants & RLS Policies (Hotel-Scoped RBAC)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_types TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hotel_venues TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_receipts TO authenticated;
GRANT SELECT ON public.room_types, public.hotel_venues TO anon;
GRANT ALL ON public.room_types, public.hotel_venues, public.notification_receipts TO service_role;

ALTER TABLE public.room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS staff_read_room_types ON public.room_types;
CREATE POLICY staff_read_room_types ON public.room_types
  FOR SELECT TO authenticated
  USING (public.auth_is_hotel_staff(hotel_id));

DROP POLICY IF EXISTS staff_write_room_types ON public.room_types;
CREATE POLICY staff_write_room_types ON public.room_types
  FOR ALL TO authenticated
  USING (public.auth_has_role(hotel_id, ARRAY['super_admin', 'hotel_admin', 'receptionist']::public.staff_role[]))
  WITH CHECK (public.auth_has_role(hotel_id, ARRAY['super_admin', 'hotel_admin', 'receptionist']::public.staff_role[]));

DROP POLICY IF EXISTS guest_read_room_types ON public.room_types;
CREATE POLICY guest_read_room_types ON public.room_types
  FOR SELECT TO anon
  USING (
    public.is_guest_session()
    AND hotel_id = public.guest_hotel_id()
    AND is_active = true
    AND is_guest_visible = true
  );

DROP POLICY IF EXISTS staff_read_hotel_venues ON public.hotel_venues;
CREATE POLICY staff_read_hotel_venues ON public.hotel_venues
  FOR SELECT TO authenticated
  USING (public.auth_is_hotel_staff(hotel_id));

DROP POLICY IF EXISTS staff_write_hotel_venues ON public.hotel_venues;
CREATE POLICY staff_write_hotel_venues ON public.hotel_venues
  FOR ALL TO authenticated
  USING (public.auth_has_role(hotel_id, ARRAY['super_admin', 'hotel_admin', 'receptionist']::public.staff_role[]))
  WITH CHECK (public.auth_has_role(hotel_id, ARRAY['super_admin', 'hotel_admin', 'receptionist']::public.staff_role[]));

DROP POLICY IF EXISTS guest_read_hotel_venues ON public.hotel_venues;
CREATE POLICY guest_read_hotel_venues ON public.hotel_venues
  FOR SELECT TO anon
  USING (
    public.is_guest_session()
    AND hotel_id = public.guest_hotel_id()
    AND is_active = true
    AND is_guest_visible = true
  );

DROP POLICY IF EXISTS staff_manage_own_receipts ON public.notification_receipts;
CREATE POLICY staff_manage_own_receipts ON public.notification_receipts
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.auth_is_hotel_staff(hotel_id))
  WITH CHECK (user_id = auth.uid() AND public.auth_is_hotel_staff(hotel_id));
