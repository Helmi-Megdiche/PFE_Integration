# GrowSafe Backend (MySQL)

Classic GrowSafe API used by the parent and child mobile apps. Lives in the integration monorepo for full-stack checkout; **no integration bridge logic here** (bridge is in `backend/` PFE API).

## Stack

- Express 5 + Sequelize
- MySQL (port 3306)
- API port **5008** (default)
- Socket.IO for messenger

## Setup

```bash
cd backends/growsafe
npm install
cp .env.example .env
# Edit .env with your MySQL credentials
npm run dev
```

Server listens on `http://0.0.0.0:5008`.

## JWT payload (for bridge integration)

| Role | Claims | Expiry |
|------|--------|--------|
| Parent | `{ idp, email }` | 1d |
| Child | `{ idenf, email }` | 7d |

The PFE bridge (`POST /api/bridge/exchange`) verifies this token and maps `idp` / `idenf` to PFE PostgreSQL UUIDs. See `docs/bridge_api.md`.

## Related docs

- `docs/INTEGRATION_SETUP.md` — run GrowSafe + PFE backends side by side
- `docs/bridge_api.md` — token exchange contract
- `docs/integration_guide-plan.md` — full integration roadmap
