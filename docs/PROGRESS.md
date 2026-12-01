# SmartStay — Development Progress Tracker

## Milestone 1: Foundation, Schema, RLS & Auth Setup
- [x] Architecture & database design approved (`product_architecture.md`)
- [x] Vite + React 19 + TypeScript + Tailwind CSS v4 + PWA initialized
- [x] Normalized multi-tenant PostgreSQL schema (`supabase/migrations/202612010001_initial_schema.sql`)
- [x] Row-Level Security (RLS) & Storage policies (`supabase/migrations/202612010002_rls_policies.sql`)
- [x] Default 7 service categories (A-G) & 12 food menu categories seeder (`supabase/migrations/202612010003_seed_defaults.sql`)
- [x] Shared domain types, Zod validators, Supabase client & Guest JWT client helper

## Upcoming Milestones
- [x] Milestone 2: QR Token Security & Guest Session Edge Functions (`_shared`, `guest-session`, `admin-qr`, `guest-requests`, `guest-orders`, `admin-staff`)
- [x] Milestone 3: Admin Core (Staff Login, RBAC, Hotel Settings, Rooms & Printable QR, Staff Management)
- [x] Milestone 4: Admin Catalog (Service Categories/Services & Food Menu Management)
- [x] Milestone 5: Guest Interface (Hotel QR + Room Number Entry, Concierge Home, Dynamic Services, Food Ordering & Cart)
- [x] Milestone 6: Live Operations (Receptionist Dashboard, Requests & Orders + Realtime Notifications + Mandatory Rejection Reason)
- [x] Milestone 7: Guest "My Requests" Tracking with Status Timeline, Realtime & PWA Polish
- [ ] Milestone 8: Unit, Integration, E2E & RLS Security Testing + Production Deployment
