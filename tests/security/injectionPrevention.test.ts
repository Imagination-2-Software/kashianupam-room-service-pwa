import { describe, expect, it } from 'vitest';
import {
  foodItemFormSchema,
  foodOrderSchema,
  loginFormSchema,
  roomFormSchema,
  serviceRequestSchema,
} from '@/shared/lib/validators';

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

describe('Query, Schema & Injection-Prevention Regression Tests', () => {
  it('escapes SQL LIKE/ILIKE wildcards so user input matches literally', () => {
    expect(escapeLikePattern('101%')).toBe('101\\%');
    expect(escapeLikePattern('10_1')).toBe('10\\_1');
    expect(escapeLikePattern('101\\admin')).toBe('101\\\\admin');
  });

  it('rejects malformed UUIDs and injection strings in Zod schemas', () => {
    const sqli = "550e8400-e29b-41d4-a716-446655440000'; DROP TABLE food_orders;--";
    const postgrestOr = '550e8400-e29b-41d4-a716-446655440000,is_active.eq.false';

    expect(
      serviceRequestSchema.safeParse({
        items: [{ serviceId: sqli, quantity: 1 }],
      }).success
    ).toBe(false);

    expect(
      foodOrderSchema.safeParse({
        items: [{ foodItemId: postgrestOr, quantity: 1 }],
      }).success
    ).toBe(false);
  });

  it('enforces quantity bounds and non-negative prices in schemas', () => {
    expect(
      foodOrderSchema.safeParse({
        items: [{ foodItemId: '550e8400-e29b-41d4-a716-446655440000', quantity: 0 }],
      }).success
    ).toBe(false);

    expect(
      foodOrderSchema.safeParse({
        items: [{ foodItemId: '550e8400-e29b-41d4-a716-446655440000', quantity: 999 }],
      }).success
    ).toBe(false);

    expect(
      foodItemFormSchema.safeParse({
        category_id: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Paneer Tikka',
        price: -50,
        dietary_type: 'veg',
      }).success
    ).toBe(false);
  });

  it('rejects oversized or invalid room and login inputs', () => {
    expect(
      roomFormSchema.safeParse({
        room_number: '1'.repeat(30),
        room_type: 'Deluxe',
        status: 'available',
      }).success
    ).toBe(false);

    expect(
      loginFormSchema.safeParse({
        email: 'not-an-email',
        password: '123',
      }).success
    ).toBe(false);
  });
});
