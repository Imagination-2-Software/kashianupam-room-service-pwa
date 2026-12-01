import { z } from 'zod';

export const serviceRequestSchema = z.object({
  categoryId: z.string().uuid().optional().nullable(),
  guestName: z.string().trim().max(100).optional().nullable(),
  specialInstructions: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        serviceId: z.string().uuid(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1, 'Select at least one service'),
});

export const foodOrderSchema = z.object({
  guestName: z.string().trim().max(100).optional().nullable(),
  specialInstructions: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        foodItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1, 'Your cart is empty'),
});

export const roomFormSchema = z.object({
  room_number: z.string().trim().min(1, 'Room number is required').max(20),
  floor: z.string().trim().max(20).optional().nullable(),
  room_type: z.string().trim().min(1, 'Room type is required').max(50),
  status: z.enum(['available', 'occupied', 'cleaning', 'maintenance', 'out_of_service']),
});

export const foodItemFormSchema = z.object({
  category_id: z.string().uuid('Select a category'),
  name: z.string().trim().min(2, 'Item name is required').max(120),
  description: z.string().trim().max(500).optional().nullable(),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(100000),
  dietary_type: z.enum(['veg', 'non_veg', 'vegan', 'egg']),
  prep_time_minutes: z.coerce.number().int().min(1).max(180).optional().nullable(),
  is_available: z.boolean().default(true),
  is_visible: z.boolean().default(true),
});

export const serviceFormSchema = z.object({
  category_id: z.string().uuid('Select a category'),
  name: z.string().trim().min(2, 'Service name is required').max(120),
  description: z.string().trim().max(400).optional().nullable(),
  icon: z.string().trim().min(1).max(50).default('concierge-bell'),
  allows_quantity: z.boolean().default(true),
  default_priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  is_available: z.boolean().default(true),
});

export const staffCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  role: z.enum(['hotel_admin', 'receptionist', 'housekeeping_staff', 'restaurant_staff']),
  phone: z.string().trim().max(25).optional().nullable(),
});

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password is required'),
});
