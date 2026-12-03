import { describe, it } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { GraphSolver } from "../src/engine/graph-solver";
import { PolicyParser } from "../src/engine/policy-parser";
import { TOPOLOGY_PRESETS } from "../src/engine/presets";
import { SnapshotStore } from "../src/infrastructure/sqlite-store";
import { createConfiguredExpressApp } from "../src/bootstrap";

describe("MeshGuard GraphSolver & PolicyParser", () => {
  const solver = new GraphSolver();
  const parser = new PolicyParser();

  it("detects multi-hop attack paths and ranks chokepoints for FinTech AWS+EKS", () => {
    const fintech = TOPOLOGY_PRESETS.find((t) => t.id === "fintech-aws-eks");
    assert.ok(fintech);

    const baseline = solver.analyze(fintech, []);
    assert.ok(
      baseline.attackPaths.length >= 4,
      "Expected at least 4 lateral attack paths",
    );
    assert.equal(baseline.summary.reachableCrownJewels, 2);
    assert.ok(baseline.summary.blastRadiusScore >= 70);
    assert.ok(baseline.chokepoints.length > 0);
    assert.ok(baseline.chokepoints[0].coveragePercent > 0);
  });

  it("severs all attack paths when chokepoint patches are applied", () => {
    const fintech = TOPOLOGY_PRESETS.find((t) => t.id === "fintech-aws-eks");
    assert.ok(fintech);

    const allPatchIds = fintech.patches.map((p) => p.id);
    const mitigated = solver.analyze(fintech, allPatchIds);

    assert.equal(mitigated.attackPaths.length, 0);
    assert.equal(mitigated.summary.reachableCrownJewels, 0);
    assert.ok(mitigated.summary.blastRadiusScore < 20);
    assert.ok(mitigated.severedEdgeIds.length >= 5);
  });

  it("reports zero reachable crown jewels on Zero-Trust Hardened Reference", () => {
    const zt = TOPOLOGY_PRESETS.find((t) => t.id === "zero-trust-reference");
    assert.ok(zt);

    const res = solver.analyze(zt, []);
    assert.equal(res.attackPaths.length, 0);
    assert.equal(res.summary.reachableCrownJewels, 0);
  });

  it("parses AWS IAM JSON and synthesizes least-privilege HCL + graph edges", () => {
    const rawIam = JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Sid: "OverPermissive",
          Effect: "Allow",
          Action: ["iam:PassRole", "secretsmanager:GetSecretValue"],
          Resource: "*",
        },
      ],
    });

    const result = parser.parseAndCompile(
      rawIam,
      "ci-runner-test",
      "cj-payment-rds",
    );
    assert.equal(result.format, "iam-json");
    assert.ok(result.findings.length >= 2);
    assert.ok(result.synthesizedEdges.length >= 2);
    assert.ok(result.terraformHcl.includes("aws_iam_policy"));
    assert.ok(result.leastPrivilegeJson.includes("aws:MultiFactorAuthPresent"));
  });

  it("parses Kubernetes RBAC YAML and flags cluster-admin / secrets hazards", () => {
    const rawYaml = `apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: rogue-operator
  namespace: prod
rules:
  - apiGroups: [""]
    resources: ["secrets", "pods/exec"]
    verbs: ["*"]`;

    const result = parser.parseAndCompile(
      rawYaml,
      "rogue-operator",
      "cj-jwt-signing",
    );
    assert.equal(result.format, "k8s-yaml");
    assert.ok(result.findings.length >= 1);
    assert.ok(result.synthesizedEdges.length >= 1);
    assert.ok(result.terraformHcl.includes("kubernetes_role_v1"));
  });
});

describe("MeshGuard SQLite SnapshotStore & NestJS HTTP API", () => {
  it("persists and deletes snapshots via SQLite store", () => {
    const tmpDb = path.join(os.tmpdir(), `meshguard-test-${Date.now()}.db`);
    const store = new SnapshotStore(tmpDb);

    const created = store.create({
      name: "Pre-Patch Audit",
      topologyId: "fintech-aws-eks",
      topologyName: "FinTech Multi-Account AWS + EKS",
      appliedPatchIds: [],
      blastRadiusScore: 88,
      totalAttackPaths: 5,
      reachableCrownJewels: 2,
      summaryJson: JSON.stringify({ blastRadiusScore: 88 }),
    });

    const list = store.list();
    assert.ok(list.some((s) => s.id === created.id));

    const deleted = store.remove(created.id);
    assert.equal(deleted, true);

    store.close();
    if (fs.existsSync(tmpDb)) {
      fs.unlinkSync(tmpDb);
    }
  });

  it("serves NestJS API routes end-to-end", async () => {
    const { expressApp, close } = await createConfiguredExpressApp(false);
    const server = expressApp.listen(0);
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const health = (await healthRes.json()) as {
        status: string;
        topologiesLoaded: number;
      };
      assert.equal(health.status, "ok");
      assert.equal(health.topologiesLoaded, 4);

      const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topologyId: "fintech-aws-eks",
          appliedPatchIds: ["patch-oidc-branch", "patch-k8s-token"],
        }),
      });
      assert.equal(analyzeRes.status, 200);
      const analyzed = (await analyzeRes.json()) as { attackPaths: unknown[] };
      assert.equal(analyzed.attackPaths.length, 0);

      const sarifRes = await fetch(`${baseUrl}/api/export/sarif`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topologyId: "saas-k8s-mesh",
          appliedPatchIds: [],
        }),
      });
      assert.equal(sarifRes.status, 200);
      const sarif = (await sarifRes.json()) as { version: string };
      assert.equal(sarif.version, "2.1.0");
    } finally {
      server.close();
      await close();
    }
  });
});
