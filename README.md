# MeshGuard — Zero-Trust IAM Blast-Radius Graph & Least-Privilege Policy Compiler

> **Map multi-hop IAM & Kubernetes lateral-movement attack paths, rank chokepoint edges by path coverage centrality, and compile least-privilege JSON & Terraform HCL patches in real time.**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00.svg)](https://svelte.dev/)
[![NestJS 11](https://img.shields.io/badge/NestJS-11-E0234E.svg)](https://nestjs.com/)
[![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57.svg)](https://nodejs.org/api/sqlite.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

---

## Why MeshGuard?

Cloud and Kubernetes teams routinely drown in thousands of disconnected IAM scanner alerts (`"Overly permissive policy"`, `"Missing MFA"`, `"Wildcard action"`), without knowing **which single privilege boundary actually connects an external entry point to a Tier-0 crown jewel** such as a production payment database or root KMS key.

**MeshGuard** solves this with:
- **Bounded Lateral-Movement Graph Solver (`GraphSolver`)**: Computes multi-hop simple paths from perimeter entry points (`GitHub OIDC`, `Edge Pods`, `API Lambdas`) to Tier-0 crown jewels across `sts:AssumeRole`, `iam:PassRole`, `iam:AttachRolePolicy`, `k8s:TokenMount`, `k8s:Impersonate`, `kms:Decrypt`, and `secretsmanager:GetSecretValue`.
- **Chokepoint Centrality Ranking**: Scores every trust edge by the percentage of active attack paths traversing it—showing the exact minimal patch set that collapses blast radius.
- **Policy-as-Code Parser & Diff Compiler (`PolicyParser`)**: Parses raw **AWS IAM Policy JSON** and **Kubernetes RBAC YAML**, detects privilege-escalation primitives, injects them directly into the live graph, and generates scoped **IAM JSON** and **Terraform HCL** diffs.
- **Compliance & CI/CD Governance**: Maps blast radius against **SOC2 CC6.1**, **NIST 800-53 AC-6**, and **CIS AWS 1.16**, persists simulation snapshots in **SQLite**, and exports **SARIF v2.1.0** and **Markdown** audit reports.

---

## Architecture Diagram

```mermaid
flowchart LR
    UI["Svelte 5 + Tailwind v4 + Svelte Motion UI"] -->|"REST JSON (/api/*)"| API["NestJS 11 + Express Gateway"]
    API -->|"Solve Attack Paths"| SOLVER["GraphSolver (BFS/DFS + Chokepoint Centrality)"]
    API -->|"Parse IAM JSON / K8s YAML"| PARSER["PolicyParser & Terraform HCL Compiler"]
    API -->|"Persist Snapshots"| DB[("SQLite Audit Ledger (node:sqlite)")]
    SOLVER -->|"Paths + Blast Radius + Compliance"| RES["Interactive Graph + Side-Sheet Diffs + SARIF v2.1.0"]
    PARSER -->|"Injected Edges + Least-Privilege HCL"| RES
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Svelte 5 (Runes), TypeScript, Vite, Tailwind CSS v4, `@humanspeak/svelte-motion`, Lucide Icons |
| **Backend** | NestJS 11, Express 5, `class-validator`, `js-yaml`, TypeScript |
| **Database** | SQLite via Node.js native `node:sqlite` (`DatabaseSync`) with automatic `/tmp` serverless placement |
| **Deployment** | Vercel (`api/index.ts` + Vite SPA) and Docker / Docker Compose |

---

## Folder Structure

```text
2026-12-02-meshguard/
├── api/
│   └── index.ts                       # Vercel Serverless entrypoint wrapping NestJS
├── backend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── controllers.ts         # NestJS REST endpoints (/api/*)
│   │   │   ├── dto.ts                 # Strict class-validator request DTOs
│   │   │   └── meshguard.service.ts   # Application orchestration & SARIF builder
│   │   ├── domain/
│   │   │   └── types.ts               # Core graph, path, patch & compliance types
│   │   ├── engine/
│   │   │   ├── graph-solver.ts        # Lateral-movement & chokepoint centrality solver
│   │   │   ├── policy-parser.ts       # AWS IAM JSON & K8s RBAC YAML compiler
│   │   │   └── presets.ts             # 4 enterprise cloud & Kubernetes topologies
│   │   ├── infrastructure/
│   │   │   └── sqlite-store.ts        # SQLite snapshot persistence repository
│   │   ├── app.module.ts
│   │   ├── bootstrap.ts               # Shared Express/NestJS app factory
│   │   └── main.ts                    # Local & Docker HTTP server entrypoint
│   └── test/
│       └── meshguard.test.ts          # Unit & end-to-end API integration tests
├── frontend/
│   ├── src/
│   │   ├── lib/
│   │   │   ├── api/client.ts          # Typed REST API client
│   │   │   ├── components/            # Navbar, HeroLanding, BlastRadiusGraph, Diff, Compiler, Ledger, Palette
│   │   │   ├── stores/                # Theme & Toast Svelte 5 rune stores
│   │   │   └── types.ts
│   │   ├── App.svelte
│   │   ├── app.css
│   │   └── main.ts
│   ├── index.html
│   └── package.json
├── Dockerfile                         # Multi-stage Node 24 production image
├── docker-compose.yml
├── vercel.json
├── .env.example
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

---

## API Documentation

Interactive OpenAPI 3.1 schema is served at `GET /api/openapi.json`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns service health, loaded topology count, and SQLite storage mode |
| `GET` | `/api/topologies` | Lists all 4 enterprise cloud/Kubernetes preset topologies |
| `GET` | `/api/topologies/:id/analyze` | Quick analysis with optional `?patches=id1,id2` query simulation |
| `POST` | `/api/analyze` | Full simulation with applied patch IDs and optional custom IAM/RBAC injection |
| `POST` | `/api/policy/parse` | Parses AWS IAM JSON or K8s RBAC YAML and compiles Terraform HCL |
| `POST` | `/api/export/sarif` | Generates a GitHub Code Scanning compatible SARIF v2.1.0 report |
| `GET` | `/api/snapshots` | Lists saved audit snapshots from SQLite |
| `POST` | `/api/snapshots` | Persists a topology & patch-state snapshot |
| `DELETE` | `/api/snapshots/:id` | Deletes a snapshot by ID |

---

## Installation & Local Development

### Prerequisites
- **Node.js 22+** (Node 24 recommended for native `node:sqlite`)
- **npm 10+**

### 1. Install Dependencies
```bash
npm install
npm --prefix frontend install
```

### 2. Run in Development Mode
```bash
# Terminal 1: NestJS API Server (http://localhost:4000)
npm run dev:backend

# Terminal 2: Svelte 5 + Vite Dev Server (http://localhost:5173, proxies /api -> :4000)
npm run dev:frontend
```

### 3. Run Verification Suite
```bash
npm test
npm run lint
npm --prefix frontend run check
npm run build
```

### 4. Run via Docker Compose
```bash
cp .env.example .env
docker compose up --build
```
Open `http://localhost:4000`.

---

## Deployment Guide

### Deploy to Vercel
1. Ensure `vercel.json` and `api/index.ts` are present (configured out of the box).
2. Run:
   ```bash
   vercel --prod
   ```
   Vercel builds `frontend/dist` and deploys `/api/*` via `api/index.ts` on Node.js serverless functions.

### Deploy to Render / Railway / Fly.io
Use the included multi-stage `Dockerfile`:
- Set `PORT=4000`, `NODE_ENV=production`, and mount a persistent volume at `/app/data` for `MESHGUARD_DB_PATH=/app/data/meshguard.db`.

---

## Future Roadmap

- [ ] **Live Cloud Discovery Connectors**: Read-only AWS IAM Access Analyzer & `kubectl` RBAC ingestion CLI.
- [ ] **Terraform Plan Diff Gate**: GitHub Action commenting blast-radius deltas directly on pull requests.
- [ ] **GCP & Azure Entra ID Support**: Federated Workload Identity & Managed Identity graph edges.
- [ ] **Automated Reachability Proof-of-Concept**: Symbolic condition solver for `aws:SourceVpce` & `aws:PrincipalTag` policies.

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines and commit conventions.

## License

Licensed under the [MIT License](./LICENSE).
