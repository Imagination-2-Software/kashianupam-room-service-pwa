export type StaffRole =
  | 'super_admin'
  | 'hotel_admin'
  | 'receptionist'
  | 'housekeeping_staff'
  | 'restaurant_staff';

export type RoomStatus =
  | 'available'
  | 'occupied'
  | 'cleaning'
  | 'maintenance'
  | 'out_of_service';

export type RequestPriority = 'low' | 'normal' | 'high' | 'urgent';

export type ServiceRequestStatus =
  | 'submitted'
  | 'acknowledged'
  | 'pending_confirmation'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type FoodOrderStatus =
  | 'submitted'
  | 'acknowledged'
  | 'pending_confirmation'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export type DietaryType = 'veg' | 'non_veg' | 'vegan' | 'egg';

export interface Hotel {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  banner_url: string | null;
  timezone: string;
  currency_code: string;
  is_active: boolean;
}

export interface HotelSettings {
  id: string;
  hotel_id: string;
  welcome_message: string;
  wifi_network: string | null;
  wifi_password: string | null;
  reception_phone: string | null;
  checkin_time: string | null;
  checkout_time: string | null;
  tax_disclaimer: string | null;
  hotel_info_json: Record<string, unknown>;
}

export interface Room {
  id: string;
  hotel_id: string;
  room_number: string;
  floor: string | null;
  room_type: string;
  room_type_id?: string | null;
  status: RoomStatus;
  active_token_version: number;
  current_stay_id: string;
  is_active: boolean;
  created_at: string;
}

export interface RoomType {
  id: string;
  hotel_id: string;
  name: string;
  short_description: string | null;
  detailed_description: string | null;
  cover_image_url: string | null;
  gallery_urls: string[];
  max_adults: number | null;
  max_children: number | null;
  max_occupancy: number | null;
  bed_type: string | null;
  room_area: number | null;
  area_unit: string;
  is_ac: boolean;
  amenities: string[];
  base_price: number | null;
  is_active: boolean;
  is_guest_visible: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface HotelVenue {
  id: string;
  hotel_id: string;
  name: string;
  category: string | null;
  cover_image_url: string | null;
  gallery_urls: string[];
  description: string | null;
  location_floor: string | null;
  seating_capacity: number | null;
  max_guest_capacity: number | null;
  standing_capacity: number | null;
  total_area: number | null;
  covered_area: number | null;
  open_area: number | null;
  area_unit: string;
  setting_type: 'indoor' | 'outdoor' | 'semi_covered' | null;
  is_ac: boolean | null;
  opening_time: string | null;
  closing_time: string | null;
  facilities: string[];
  optional_pricing: number | null;
  additional_notes: string | null;
  banquet_layouts: {
    theatre?: number | null;
    round_table?: number | null;
    classroom?: number | null;
    standing?: number | null;
    conference?: number | null;
  };
  is_active: boolean;
  is_guest_visible: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface NotificationReceipt {
  id: string;
  hotel_id: string;
  notification_id: string;
  user_id: string;
  read_at: string | null;
  dismissed_at: string | null;
  created_at: string;
}

export interface ServiceCategory {
  id: string;
  hotel_id: string;
  name: string;
  slug: string;
  icon: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface ServiceFieldDef {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select' | 'time' | 'date';
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export interface ServiceItem {
  id: string;
  hotel_id: string;
  category_id: string;
  name: string;
  description: string | null;
  icon: string;
  allows_quantity: boolean;
  default_priority: RequestPriority;
  input_schema?: ServiceFieldDef[];
  is_available: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface ServiceRequestItem {
  id: string;
  service_id: string | null;
  service_name_snapshot: string;
  quantity: number;
  details_json?: Record<string, string | number>;
}

export interface ServiceRequest {
  id: string;
  hotel_id: string;
  room_id: string;
  stay_id: string;
  request_code: string;
  category_id: string | null;
  status: ServiceRequestStatus;
  priority: RequestPriority;
  guest_name: string | null;
  special_instructions: string | null;
  internal_notes: string | null;
  rejection_reason: string | null;
  assigned_to: string | null;
  acknowledged_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  rooms?: Pick<Room, 'room_number' | 'floor' | 'room_type'>;
  service_categories?: Pick<ServiceCategory, 'name' | 'slug'> | null;
  service_request_items?: ServiceRequestItem[];
}

export interface FoodCategory {
  id: string;
  hotel_id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface FoodItem {
  id: string;
  hotel_id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  dietary_type: DietaryType;
  image_url: string | null;
  prep_time_minutes: number | null;
  is_available: boolean;
  is_visible: boolean;
  sort_order: number;
}

export interface FoodOrderItem {
  id: string;
  food_item_id: string | null;
  item_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  line_total: number;
}

export interface FoodOrder {
  id: string;
  hotel_id: string;
  room_id: string;
  stay_id: string;
  order_code: string;
  status: FoodOrderStatus;
  guest_name: string | null;
  subtotal: number;
  payment_mode: string;
  special_instructions: string | null;
  internal_notes: string | null;
  rejection_reason: string | null;
  assigned_to: string | null;
  acknowledged_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  rooms?: Pick<Room, 'room_number' | 'floor' | 'room_type'>;
  food_order_items?: FoodOrderItem[];
}

export interface NotificationItem {
  id: string;
  hotel_id: string;
  target_role: StaffRole | null;
  target_user_id: string | null;
  entity_type: 'service_request' | 'food_order';
  entity_id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface GuestSessionContext {
  jwt: string;
  hotel: Hotel;
  settings: HotelSettings;
  room: Pick<Room, 'id' | 'room_number' | 'floor' | 'room_type'>;
  stayId: string;
  expiresAt: number;
}
