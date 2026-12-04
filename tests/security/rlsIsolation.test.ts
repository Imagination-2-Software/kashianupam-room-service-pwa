import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Database RLS, Storage, Function & Cross-Tenant Isolation Verification', () => {
  const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');
  const allSql = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  it('enables Row-Level Security on every table in public schema', () => {
    const tables = [
      'hotels',
      'hotel_settings',
      'user_profiles',
      'hotel_users',
      'rooms',
      'room_access_tokens',
      'service_categories',
      'services',
      'service_requests',
      'service_request_items',
      'food_categories',
      'food_items',
      'food_orders',
      'food_order_items',
      'request_status_history',
      'notifications',
      'audit_logs',
      'rate_limit_events',
    ];

    for (const tbl of tables) {
      expect(allSql).toContain(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it('revokes public/anon/authenticated execution on SECURITY DEFINER RPCs', () => {
    expect(allSql).toContain(
      'REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;'
    );
    expect(allSql).toContain(
      'REVOKE ALL ON FUNCTION public.seed_default_hotel_catalog(UUID) FROM PUBLIC, anon, authenticated;'
    );
  });

  it('blocks guest sessions from staff helpers and storage mutations', () => {
    expect(allSql).toContain('SELECT NOT public.is_guest_session()');
    expect(allSql).toContain('NOT public.is_guest_session()');
  });

  it('enforces cross-user notification isolation and prevents actor_user_id spoofing', () => {
    expect(allSql).toContain('target_user_id IS NULL');
    expect(allSql).toContain('target_user_id = auth.uid()');
    expect(allSql).toContain('actor_user_id IS NULL OR actor_user_id = auth.uid()');
  });

  it('enforces cross-tenant storage folder isolation by hotel_id', () => {
    expect(allSql).toContain("(storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'");
    expect(allSql).toContain('public.auth_has_role(');
  });
});
