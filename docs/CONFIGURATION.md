# Configuration reference

Every environment variable Synapse reads, with its default. Copy `.env.example` to `.env` and fill in what you need.
Values are parsed and validated in `src/server/env.ts` unless noted otherwise; an invalid value stops the process at startup.
All keys are for dedicated, low-value **testnet** wallets only.

## Monad testnet

| Variable | Default | Purpose |
|---|---|---|
| `MONAD_RPC_URL` | `https://testnet-rpc.monad.xyz` | JSON-RPC endpoint (must be a URL) |
| `MONAD_CHAIN_ID` | `10143` | Expected chain id; signing is refused if the RPC reports another chain |
| `MONAD_ESCROW_ADDRESS` | empty | `TaskEscrow` address, written by `npm run deploy:escrow`. While empty, escrow steps report "not configured" |
| `MONAD_TESTNET_EXPLORER_URL` | `https://testnet.monadvision.com` | Base URL for transaction and address links |

## x402 paid data

| Variable | Default | Purpose |
|---|---|---|
| `X402_FACILITATOR_URL` | `https://x402-facilitator.molandak.org` | x402 facilitator that verifies and settles payments |
| `X402_NETWORK_ID` | `eip155:10143` | CAIP-2 network id used in payment requirements |
| `X402_ASSET_ADDRESS` | Circle testnet USDC | ERC-20 asset paid over x402 (6 decimals) |
| `X402_PAY_TO` | empty | Address that receives x402 payments for the paid data service |
| `X402_SERVICE_URL` | `http://localhost:4021` | Where workers reach the paid data service |
| `X402_SERVICE_PORT` | `4021` | Port the paid data service listens on (`npm run service`) |

## LLM planner (optional)

| Variable | Default | Purpose |
|---|---|---|
| `LLM_API_KEY` | empty | Key for an OpenAI-compatible chat API. Empty means the rule-based planner is used |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | API base URL (`.env.example` sets Groq) |
| `LLM_MODEL` | `gpt-4o-mini` | Model name (`.env.example` sets `openai/gpt-oss-20b`) |
| `LLM_REASONING_EFFORT` | empty | `low`, `medium` or `high` for reasoning models; leave empty otherwise |

## Persistence and operator access

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `file:./data/synapse.db` | SQLite database file (`:memory:` in tests) |
| `SESSION_SECRET` | empty | At least 32 characters; signs the operator session cookie. Required to log in |
| `OPERATOR_ACCESS_TOKEN` | empty | Token typed into `/login`. Empty disables login |
| `INSECURE_COOKIES` | unset | Set to `1` to drop the `Secure` cookie flag in production builds served over plain HTTP (read in `src/app/api/session/route.ts`) |

## Signing keys and payees

| Variable | Default | Purpose |
|---|---|---|
| `OPERATOR_PRIVATE_KEY` | empty | Deploys and funds escrow, signs x402 authorizations. Needs testnet MON and USDC |
| `WORKER_A_PRIVATE_KEY`, `WORKER_B_PRIVATE_KEY` | empty | Worker identities; Worker B submits the result hash on-chain |
| `WORKER_A_ADDRESS`, `WORKER_B_ADDRESS` | empty | Payee addresses stored on the worker records (read in `src/server/registry.ts`) |
| `OPERATOR_ADDRESS`, `PROVIDER_PRIVATE_KEY`, `PROVIDER_ADDRESS` | empty | Bookkeeping only in `.env.example`; not read by the code |

Private keys must be `0x` followed by 64 hex characters, and addresses `0x` followed by 40. Empty values are treated as not set.

## Budget policy ceilings

Per-workflow ceilings. Users can lower them in the dashboard but never raise them.

| Variable | Default | Purpose |
|---|---|---|
| `POLICY_MAX_X402_USDC` | `0.05` | Total x402 spend per workflow |
| `POLICY_MAX_PER_CALL_USDC` | `0.02` | Largest single x402 payment |
| `POLICY_APPROVAL_THRESHOLD_USDC` | `0.015` | Payments above this need explicit operator approval |
| `POLICY_MAX_ESCROW_MON` | `0.01` | MON locked in escrow per workflow |
| `POLICY_MAX_GAS_MON` | `0.05` | Gas allowance per workflow |

## Runtime tuning

| Variable | Default | Purpose |
|---|---|---|
| `LEASE_MS` | `8000` | Task lease length; a worker that misses heartbeats for this long loses the task |
| `DEMO_STEP_DELAY_MS` | `1500` | Pause between worker steps so the demo is watchable (`0` in tests) |
| `WORKER_RESTART_MS` | `15000` | Delay before `scripts/supervise.ts` restarts a crashed worker |
| `API_ORIGIN` | unset | On serverless hosting, proxy `/api/*` to a persistent backend (read in `next.config.ts`) |
