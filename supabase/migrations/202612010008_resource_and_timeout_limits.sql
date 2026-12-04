-- Migration 0008: Database Resource & Statement Timeout Limits
-- Prevents long-running queries or filter abuse from exhausting DB connections.

ALTER ROLE anon SET statement_timeout = '8s';
ALTER ROLE authenticated SET statement_timeout = '10s';
