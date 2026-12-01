-- SmartStay Default Catalog Seeder Function
-- Seeds the complete 7 service categories (A-G) and 12 food menu categories for a hotel.

CREATE OR REPLACE FUNCTION public.seed_default_hotel_catalog(target_hotel_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cat_id UUID;
BEGIN
  -- A. Housekeeping Services
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Housekeeping Services', 'housekeeping-services', 'sparkles', 'Room cleaning, linen refresh, and extra bedding', 1)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'sparkles', s.qty, s.ord
  FROM (VALUES
    ('Complete Room Cleaning', false, 1),
    ('Bed Making', false, 2),
    ('Bedsheet Change', false, 3),
    ('Pillow Change', true, 4),
    ('Blanket Replacement', true, 5),
    ('Towel Replacement', true, 6),
    ('Bathroom Cleaning', false, 7),
    ('Toilet Cleaning', false, 8),
    ('Floor Cleaning', false, 9),
    ('Dusting', false, 10),
    ('Room Freshening', false, 11),
    ('Dustbin Cleaning', false, 12),
    ('Extra Mattress Request', true, 13),
    ('Extra Pillow Request', true, 14),
    ('Extra Blanket Request', true, 15)
  ) AS s(name, qty, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- B. Bathroom & Toiletries
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Bathroom & Toiletries', 'bathroom-toiletries', 'bath', 'Fresh towels, bathrobes, and personal care kits', 2)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'bath', true, s.ord
  FROM (VALUES
    ('Fresh Towels', 1), ('Hand Towels', 2), ('Bath Towels', 3), ('Bathrobe', 4),
    ('Shampoo', 5), ('Conditioner', 6), ('Body Wash', 7), ('Hand Wash', 8),
    ('Soap', 9), ('Dental Kit', 10), ('Shaving Kit', 11), ('Hair Dryer', 12),
    ('Toilet Paper', 13), ('Bathroom Slippers', 14)
  ) AS s(name, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- C. Water & Beverages
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Water & Beverages', 'water-beverages', 'cup-soda', 'Complimentary water, hot beverages, and ice', 3)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'cup-soda', true, s.ord
  FROM (VALUES
    ('Drinking Water Bottle', 1), ('Mineral Water', 2), ('Hot Water', 3),
    ('Tea', 4), ('Coffee', 5), ('Green Tea', 6), ('Milk', 7), ('Ice Cubes', 8)
  ) AS s(name, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- D. Room Essentials
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Room Essentials', 'room-essentials', 'lamp', 'Ironing, hangers, adapters, and room furniture', 4)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'lamp', true, s.ord
  FROM (VALUES
    ('Extra Hangers', 1), ('Iron', 2), ('Ironing Board', 3), ('Extra Chair', 4),
    ('Extra Table', 5), ('Room Slippers', 6), ('Sewing Kit', 7), ('Adapter', 8),
    ('Charger Assistance', 9), ('Additional Trash Bag', 10)
  ) AS s(name, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- E. Maintenance & Technical Support
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Maintenance & Technical Support', 'maintenance-support', 'wrench', 'AC, TV, Wi-Fi, plumbing, and electrical assistance', 5)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, default_priority, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'wrench', false, 'high'::public.request_priority, s.ord
  FROM (VALUES
    ('AC Not Working', 1), ('TV Not Working', 2), ('Wi-Fi Problem', 3),
    ('Light Not Working', 4), ('Fan Problem', 5), ('Bathroom Plumbing Issue', 6),
    ('Hot Water Issue', 7), ('Door Lock Issue', 8), ('Electrical Problem', 9),
    ('Other Maintenance Request', 10)
  ) AS s(name, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- F. Guest Comfort & Special Requests
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Guest Comfort & Special Requests', 'guest-comfort', 'heart-handshake', 'Wake-up calls, celebrations, laundry, and travel help', 6)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'heart-handshake', false, s.ord
  FROM (VALUES
    ('Wake-Up Call', 1), ('Luggage Assistance', 2), ('Room Decoration', 3),
    ('Birthday Decoration', 4), ('Anniversary Arrangement', 5), ('Travel Assistance', 6),
    ('Taxi / Cab Assistance', 7), ('Laundry Pickup', 8), ('Ironing Service', 9),
    ('Doctor Assistance', 10)
  ) AS s(name, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- G. Reception & Concierge
  INSERT INTO public.service_categories (hotel_id, name, slug, icon, description, sort_order)
  VALUES (target_hotel_id, 'Reception & Concierge', 'reception-concierge', 'bell-ring', 'Front desk inquiries, checkout requests, and support', 7)
  ON CONFLICT (hotel_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_id;

  INSERT INTO public.services (hotel_id, category_id, name, icon, allows_quantity, sort_order)
  SELECT target_hotel_id, v_cat_id, s.name, 'bell-ring', false, s.ord
  FROM (VALUES
    ('Contact Reception', 1), ('Request Information', 2), ('Ask for Late Checkout', 3),
    ('Ask for Early Check-in', 4), ('Request Room Change', 5), ('Report a Problem', 6),
    ('Request Manager Assistance', 7)
  ) AS s(name, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.services ex WHERE ex.hotel_id = target_hotel_id AND ex.category_id = v_cat_id AND ex.name = s.name
  );

  -- 12 Food Menu Categories
  INSERT INTO public.food_categories (hotel_id, name, slug, sort_order)
  VALUES
    (target_hotel_id, 'Breakfast', 'breakfast', 1),
    (target_hotel_id, 'Starters', 'starters', 2),
    (target_hotel_id, 'Indian Main Course', 'indian-main-course', 3),
    (target_hotel_id, 'Chinese', 'chinese', 4),
    (target_hotel_id, 'Continental', 'continental', 5),
    (target_hotel_id, 'Snacks', 'snacks', 6),
    (target_hotel_id, 'Rice & Biryani', 'rice-biryani', 7),
    (target_hotel_id, 'Breads', 'breads', 8),
    (target_hotel_id, 'Desserts', 'desserts', 9),
    (target_hotel_id, 'Beverages', 'beverages', 10),
    (target_hotel_id, 'Tea & Coffee', 'tea-coffee', 11),
    (target_hotel_id, 'Late Night Menu', 'late-night-menu', 12)
  ON CONFLICT (hotel_id, slug) DO NOTHING;
END;
$$;
