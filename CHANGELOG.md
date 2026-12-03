# Changelog

All notable changes to **MeshGuard** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-02

### Added
- **GraphSolver Engine**: Bounded BFS/DFS lateral-movement attack-path solver, exploitability scorer, and chokepoint path-coverage centrality ranker.
- **Policy-as-Code Compiler**: AWS IAM JSON and Kubernetes RBAC YAML parser that detects wildcard grants, unscoped `iam:PassRole`, `sts:AssumeRole` missing MFA/`ExternalId`, and synthesizes least-privilege JSON + Terraform HCL patches.
- **4 Enterprise Topologies**: FinTech Multi-Account AWS + EKS, Healthcare HIPAA Clinical Lakehouse, SaaS Multi-Tenant Kubernetes Mesh, and Zero-Trust Hardened Reference.
- **NestJS REST API & SQLite Ledger**: Full CRUD snapshot store via `node:sqlite`, SARIF v2.1.0 exporter, DTO validation, and OpenAPI 3.1 schema (`/api/openapi.json`).
- **Svelte 5 + Tailwind v4 UI**: Interactive tiered Blast-Radius SVG graph with animated attack beams, side-sheet inspector drawer, dual Light/Dark themes, `⌘K` Command Palette, CISO/Engineer persona toggle, and `@humanspeak/svelte-motion` animations.
- **Docker & Vercel Deployment**: Multi-stage `Dockerfile`, `docker-compose.yml`, and serverless `api/index.ts` entrypoint.
