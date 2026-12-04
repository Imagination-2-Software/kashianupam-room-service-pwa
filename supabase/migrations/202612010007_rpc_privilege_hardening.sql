-- Migration 0007: Database RPC Privilege Hardening
-- Prevents anon/authenticated clients from invoking internal SECURITY DEFINER RPCs directly.

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.seed_default_hotel_catalog(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_default_hotel_catalog(UUID) TO service_role;
