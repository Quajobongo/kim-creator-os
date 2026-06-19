# KIM Opportunity OS

KIM turns source content into an evidence-backed offer, launch assets, and a seven-day validation sprint.

## Local development

```bash
npm install
npm run dev
```

## Verification

```bash
npm test
npm run build
```

## Production services

Copy `.env.example` to `.env.local` and configure:

- `OPENAI_API_KEY` for structured AI analysis
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for authentication and persistence

The application keeps a tested evidence-based fallback when OpenAI is not configured. Apply the migration in `supabase/migrations` before enabling saved workspaces.
