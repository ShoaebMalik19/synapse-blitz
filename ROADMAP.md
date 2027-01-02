# Roadmap

Small, steady improvements to Synapse, one per day. Each item should be shippable on its own
and leave `npm run lint`, `npm run typecheck` and `npm test` green. Checked items are done.

## Tests
- [ ] Unit tests for `src/server/http.ts` error mapping
- [ ] Unit tests for `formatUnits` / `toBaseUnits` in `src/server/core.ts`
- [ ] Unit tests for `stableStringify` key ordering
- [x] Unit tests for budget input validation (`src/server/budget-input.ts`)
- [x] Unit tests for `src/server/verify.ts`
- [x] Unit tests for `src/server/auth.ts` session helpers
- [x] Unit tests for `src/server/registry.ts` worker seeding and eligibility
- [x] Unit tests for `src/server/tasks.ts` plan storage and checkpoints
- [x] Unit tests for env parsing edge cases in `src/server/env.ts`

## Fixes and hardening
- [ ] API: reject unknown JSON fields in POST bodies (strict zod objects)
- [ ] Session route: rate-limit failed login attempts
- [ ] Budget: require the approval threshold to be no larger than the total x402 budget
- [ ] API: return consistent error shapes for validation failures across routes
- [x] Orchestrator: log a clear message when a worker lease expires
- [x] Planner: cap and trim very long LLM notes before storing them (network errors now clipped like HTTP errors)

## Features
- [x] `npm run status`: add a `--json` flag for scripting
- [x] Dashboard: show the time since each worker's last heartbeat (already shown on worker cards)
- [x] Result page: copy-to-clipboard for the final briefing
- [x] Workflows list: filter by status

## Maintenance
- [x] Vitest config: use `import.meta.dirname` instead of `__dirname` (removes the Vite native-config warning)

## Docs
- [ ] CONTRIBUTING.md with setup, scripts and test commands
- [x] Document every `.env.example` variable in one table (docs/CONFIGURATION.md)
- [ ] Add a short troubleshooting section to README.md
