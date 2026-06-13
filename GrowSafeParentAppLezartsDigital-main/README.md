# GrowSafe Parent App (Expo)

Expo parent app with GrowSafe classic features and **PFE AI dashboard** (Phase 3).

## Prerequisites

- GrowSafe backend on port **5008**
- PFE backend on port **3000** (bridge + AI APIs)
- Node.js 22+

## Environment

Copy `.env.example` to `.env` and set your LAN IP:

```env
EXPO_PUBLIC_API_HOST=10.184.65.181
EXPO_PUBLIC_API_PORT=5008
EXPO_PUBLIC_PFE_HOST=10.184.65.181
EXPO_PUBLIC_PFE_PORT=3000
```

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_HOST` | GrowSafe API host |
| `EXPO_PUBLIC_API_PORT` | GrowSafe API port (5008) |
| `EXPO_PUBLIC_PFE_HOST` | PFE AI API host |
| `EXPO_PUBLIC_PFE_PORT` | PFE AI API port (3000) |

On Android emulator, both clients automatically use `10.0.2.2`.

## Install & run

```bash
npm install
npx expo start
```

For a physical device on the same Wi‑Fi, use your PC LAN IP in `.env`.

## AI dashboard (Phase 3)

After parent login, the app exchanges a GrowSafe JWT for a PFE token via `/api/bridge/exchange`.

Entry points:

- **Child list** — stats chart icon on each child row
- **Control hub** (`ControllePage`) — “AI Safety Dashboard” card

The dashboard shows scores, 7-day trend, mission approvals, badges, interests, and parent rewards.

## Learn more

- [Expo documentation](https://docs.expo.dev/)
- Integration monorepo: `docs/INTEGRATION_SETUP.md`, `docs/bridge_api.md`
