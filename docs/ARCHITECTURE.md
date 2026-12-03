# MeshGuard Architecture & Security Engine Design

## 1. System Overview

MeshGuard is structured around **Clean Architecture** and **SOLID** principles, separating pure graph/policy algorithms (`backend/src/engine`) from NestJS HTTP transport (`backend/src/api`) and SQLite persistence (`backend/src/infrastructure`).

```mermaid
flowchart TD
    subgraph Client["Svelte 5 Frontend (Vite + Tailwind v4)"]
        HERO["HeroLanding + Live Chain Preview"]
        GRAPH["BlastRadiusGraph SVG Canvas"]
        DIFF["PatchDiffWorkbench (IAM JSON / HCL)"]
        COMP["PolicyCompilerView"]
        LEDGER["AuditLedgerView + SARIF Export"]
    end

    subgraph Server["NestJS 11 API Gateway"]
        CTRL["MeshGuardController (/api/*)"]
        SVC["MeshGuardService"]
        SOLVER["GraphSolver (BFS/DFS + Chokepoints)"]
        PARSER["PolicyParser (IAM JSON + K8s YAML)"]
        STORE["SnapshotStore (node:sqlite)"]
    end

    HERO --> CTRL
    GRAPH --> CTRL
    DIFF --> CTRL
    COMP --> CTRL
    LEDGER --> CTRL

    CTRL --> SVC
    SVC --> SOLVER
    SVC --> PARSER
    SVC --> STORE
```

## 2. Attack-Path & Chokepoint Algorithm

1. **Patch Application**: Active `RemediationPatch` entries either sever an edge (`sever_edge`) or raise edge friction above the traversal threshold (`harden_edge`) while marking conditional guardrails (`mfaRequired`, `resourceScoped`).
2. **Bounded Path Enumeration**: Starting from every `isEntryPoint` node (Tier 0), depth-first search enumerates simple paths up to `MAX_PATH_HOPS = 6` ending at `isCrownJewel` nodes (Tier 3).
3. **Exploitability Scoring**: Each path receives a `0–100` score weighted by average edge friction, hop count, and wildcard action breadth.
4. **Chokepoint Centrality**: Every edge is ranked by `pathsTraversed / totalAttackPaths`, surfacing the highest-leverage least-privilege fix first.
