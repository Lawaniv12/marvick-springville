# MarvicSpringville

Angular 18 standalone application for the MarvicSpringville parent platform and the Dr. Maryann Lawani and Victor Lawani personal brands.

See [DESIGN-SYSTEM.md](./DESIGN-SYSTEM.md) for the visual language, responsive behavior, content hierarchy, image direction, motion, and component standards.

## Phase 1 routes

- `/` — parent gateway and brand selector
- `/dr-maryann` — health, wellness, medical education, books, articles, resources, and consultation landing page
- `/victor` — personal growth, books, articles, music, and resources landing page
- `/account` — account placeholder
- `/library` — library placeholder

Legacy agency routes redirect to the gateway or a matching brand section. Their old feature source remains temporarily for reference and can be removed after the migration is accepted.

## Supabase

The Phase 1 schema, initial brands/authors, RLS policies, and Victor's featured book seed are in `supabase/migrations/202611160001_multi_brand_phase1.sql`. Review the target project and apply the migration before using Supabase-backed content. It intentionally creates only `brands`, `authors`, `content_items`, and `content_brands`.

The frontend brand copy and the initial featured-book presentation are configured in `src/app/core/data/brand-data.ts`. Newsletter UI is present but does not collect email addresses; newsletter persistence is outside the Phase 1 schema.

## Development

```powershell
npm.cmd start
npm.cmd run build
npm.cmd test -- --watch=false
```

The project uses Angular CLI 18.2.21. Production build artifacts are written to `dist/`.
