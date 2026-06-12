# Integration Setup — Run Full Stack Locally

Run **both backends** side by side before Phase 1 bridge work or mobile integration.

| Service | Path | DB | Default port |
|---------|------|-----|--------------|
| **PFE AI API** | `backend/` | PostgreSQL | **3000** |
| **GrowSafe API** | `backends/growsafe/` | MySQL | **5008** |

Mobile apps (when configured):

| App | API target |
|-----|------------|
| GrowSafe parent / child | `http://<LAN_IP>:5008` |
| PFE AI layer (after bridge) | `http://<LAN_IP>:3000` |

Replace `<LAN_IP>` with your PC Wi‑Fi IPv4 (`ipconfig` on Windows). Example: `10.184.65.181`.

---

## 1. PFE backend (PostgreSQL)

```powershell
cd backend
npm install
copy .env.example .env
# Edit DATABASE_URL, JWT_SECRET

npm run db:up        # Docker PostgreSQL on host port 5433
npm run db:migrate   # Includes 000–015; 016 bridge table waits for Phase 1
npm run dev          # http://localhost:3000
```

Health check:

```powershell
curl http://localhost:3000/api/health
```

Expected: `{"status":"ok"}`

Dev child token (AI MobileApp only, until bridge exists):

```powershell
curl http://localhost:3000/api/dev/child-token
```

---

## 2. GrowSafe backend (MySQL)

Prerequisites: MySQL 8+ running locally (or Docker on port 3306).

```powershell
cd backends/growsafe
npm install
copy .env.example .env
# Edit DB_HOST, DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET

npm run dev          # http://localhost:5008
```

The server auto-creates the database name from `DB_NAME` on startup (`config/db.js`).

Verify (after seeding or creating a parent account):

```powershell
curl http://localhost:5008/
```

---

## 3. Shared JWT secret (bridge Option A — demo)

For bridge token exchange, use the **same** `JWT_SECRET` in both `.env` files:

```env
# backend/.env (PFE)
JWT_SECRET=your_shared_dev_secret_min_32_chars
JWT_ISSUER=pfe-parental-control
GROWSAFE_API_BASE_URL=http://localhost:5008

# backends/growsafe/.env
JWT_SECRET=your_shared_dev_secret_min_32_chars
```

Optional override if secrets must differ later:

```env
GROWSAFE_JWT_SECRET=<growsafe-only-secret>
```

After `npm run db:migrate` in `backend/`, migration `016_identity_bridge.sql` creates `growsafe_identity_map`.

**Test bridge:**

```powershell
# After GrowSafe child/parent login, paste token:
curl -X POST http://localhost:3000/api/bridge/exchange `
  -H "Content-Type: application/json" `
  -d '{\"growsafeToken\":\"<GrowSafe JWT>\"}'
```

---

## 4. Run both (two terminals)

**Terminal 1 — PFE**

```powershell
cd backend
npm run dev
```

**Terminal 2 — GrowSafe**

```powershell
cd backends/growsafe
npm run dev
```

**Terminal 3 — Parent app (optional)**

```powershell
cd GrowSafeParentAppLezartsDigital-main
# .env: EXPO_PUBLIC_API_HOST=<LAN_IP>, EXPO_PUBLIC_API_PORT=5008
npx expo start --dev-client
```

**Terminal 4 — Child app (optional)**

```powershell
cd childVersionGrowSfaeAtLezarts.digital-main
npm start
```

---

## 5. Firewall (physical device)

Allow inbound TCP on ports **5008**, **3000**, and **8081** (Metro) for your LAN profile, or use `adb reverse`:

```powershell
adb reverse tcp:5008 tcp:5008
adb reverse tcp:3000 tcp:3000
adb reverse tcp:8081 tcp:8081
```

GrowSafe parent includes `scripts/allow-backend-firewall.ps1` for port 5008.

---

## 6. Phase checklist

| Phase | What works |
|-------|------------|
| **0** | Both backends in repo; docs + migration draft + SDK scaffold |
| **1** (now) | `POST /api/bridge/exchange` + migration 016 + bridge service |
| **2** | Child app dual API + AI native modules |
| **3** | Parent app AI dashboard screens |

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| PFE `Database connection failed` | `npm run db:up` in `backend/` |
| GrowSafe `Unable to connect to the database` | Start MySQL; check `DB_*` in `.env` |
| Parent signup network error on phone | Set `EXPO_PUBLIC_API_HOST` to PC LAN IP; open firewall :5008 |
| Port 5008 in use | `Get-NetTCPConnection -LocalPort 5008` and stop conflicting process |

---

## Related docs

- `docs/bridge_api.md`
- `docs/integration_guide-plan.md`
- `backends/growsafe/README.md`
