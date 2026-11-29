# FurniVision AI Edge Function

Server-side handler for AI furniture recommendations and room-photo analysis.
All provider credentials stay in Supabase secrets — nothing in this folder is
shipped to the browser.

## 1. Deploy

```bash
supabase functions deploy furnivision-ai --no-verify-jwt=false
```

The frontend calls it through `supabase.functions.invoke('furnivision-ai', …)`,
which forwards the signed-in user's JWT. The function verifies that JWT with
`auth.getUser(token)` before doing any work.

## 2. Configure secrets (server side only)

```bash
supabase secrets set AI_API_KEY=your-server-side-provider-key
supabase secrets set AI_API_URL=https://api.openai.com/v1/chat/completions
supabase secrets set AI_TEXT_MODEL=gpt-4o-mini
supabase secrets set AI_VISION_MODEL=gpt-4o-mini
```

| Secret | Required | Purpose |
| --- | --- | --- |
| `AI_API_KEY` | yes | Provider key. Read with `Deno.env.get`, never returned to clients. |
| `AI_API_URL` | no | Any OpenAI-compatible chat-completions endpoint. |
| `AI_TEXT_MODEL` | no | Model for catalog-grounded recommendations. |
| `AI_VISION_MODEL` | no | Multimodal model for room-photo analysis. |

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are
provided automatically by the Supabase Edge runtime. The service-role key is
**not** used by this function; every Supabase client is created with the
caller's JWT so existing RLS remains the authorisation boundary.

**Do not add any of these values to `VITE_`-prefixed variables.** Anything
prefixed with `VITE_` is embedded in the production JavaScript bundle.

## 3. Apply the storage migration

Run `supabase/phase4_ai_room_storage.sql` in the Supabase SQL Editor. It adds a
single private `room-images` bucket with owner-only policies. It does not alter
existing tables, grants, roles or policies.

## 4. Behaviour

| Action | Input | Output |
| --- | --- | --- |
| `recommend` | room type, category, budget, style, notes | Product ids + reasons + summary |
| `analyze_room` | private image path, notes | Structured room analysis |

- Recommendations are restricted to product ids returned by a live catalog
  query inside the same request. Invented ids are discarded.
- Budget precedence is deterministic: a manually edited budget filter wins;
  otherwise an explicit budget extracted from the natural-language prompt wins
  over an untouched default filter. The resolved ceiling is pushed into the
  catalog query (`.lte('price', ...)`), applied again after mapping, and
  returned as `effectiveBudget` + `budgetSource` so the browser can display the
  exact same value that was used for filtering and ranking.
- Exact boundaries are inclusive: ₹20,000, ₹60,000, ₹85,000 and ₹1,00,000 are
  all valid. Negative, malformed and unsupported amounts are rejected.
- Room images are resolved through `createSignedUrl` on the private bucket;
  because RLS applies, another customer's path cannot be analysed.
- If `AI_API_KEY` is absent the function returns HTTP 503 with
  `AI_NOT_CONFIGURED`. The UI shows a configuration message — it never
  fabricates a recommendation or analysis.
- If the provider output cannot be parsed, the function returns an error. It
  never substitutes a hardcoded "analysis".

## 5. Verification

```bash
npm test            # unit tests + static security assertions
npm run test:ai:live  # optional provider connectivity check (needs AI_API_KEY locally)
```
