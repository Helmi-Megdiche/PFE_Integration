# Backends

This folder groups API servers for the integration monorepo.

| Service | Path | Database | Port |
|---------|------|----------|------|
| **GrowSafe API** | [`growsafe/`](./growsafe/) | MySQL | **5008** |

The **PFE AI API** lives at repo root [`backend/`](../backend/) (PostgreSQL, port **3000**). It is not under `backends/` yet — a Phase 4 refactor may move it to `backends/pfe/`.

**Setup:** [`docs/INTEGRATION_SETUP.md`](../docs/INTEGRATION_SETUP.md)
