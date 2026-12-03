# Contributing to MeshGuard

Thank you for your interest in contributing to **MeshGuard**!

## Development Workflow

1. Fork the repository and create a feature branch (`git checkout -b feat/new-cloud-provider`).
2. Install dependencies at both root and frontend:
   ```bash
   npm install
   npm --prefix frontend install
   ```
3. Run tests, typechecks, and linters before opening a pull request:
   ```bash
   npm test
   npm run lint
   npm --prefix frontend run check
   npm run build
   ```
4. Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`).

## Adding a New Topology or Policy Rule

- Add new preset topologies in `backend/src/engine/presets.ts`.
- Add new IAM / RBAC hazard detection rules in `backend/src/engine/policy-parser.ts` with corresponding tests in `backend/test/meshguard.test.ts`.
- Ensure every patch includes `complianceControls`, `beforeSnippet`, and `afterSnippet` for the side-by-side diff compiler.
