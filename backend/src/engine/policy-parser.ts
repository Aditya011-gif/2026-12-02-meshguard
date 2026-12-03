import yaml from "js-yaml";
import {
  GraphEdge,
  GraphNode,
  ParsedPolicyResult,
  PolicyFinding,
  RemediationPatch,
  RiskSeverity,
} from "../domain/types";

interface IamStatement {
  Sid?: string;
  Effect?: string;
  Action?: string | string[];
  NotAction?: string | string[];
  Resource?: string | string[];
  Condition?: Record<string, unknown>;
}

interface IamPolicyDocument {
  Version?: string;
  Statement?: IamStatement | IamStatement[];
}

interface K8sRule {
  apiGroups?: string[];
  resources?: string[];
  verbs?: string[];
}

interface K8sRbacDocument {
  apiVersion?: string;
  kind?: string;
  metadata?: {
    name?: string;
    namespace?: string;
  };
  rules?: K8sRule[];
  roleRef?: {
    kind?: string;
    name?: string;
  };
  subjects?: Array<{
    kind?: string;
    name?: string;
    namespace?: string;
  }>;
}

const HIGH_RISK_ACTIONS: Array<{
  pattern: RegExp;
  ruleId: string;
  title: string;
  severity: RiskSeverity;
  mechanism: string;
  hint: string;
  controls: string[];
}> = [
  {
    pattern: /^(\*|iam:\*)$/,
    ruleId: "MG-IAM-001",
    title: "Wildcard Administrative Privilege (*)",
    severity: "CRITICAL",
    mechanism: "iam:AttachRolePolicy",
    hint: "Replace wildcard actions with explicit service-scoped read/write actions.",
    controls: ["SOC2 CC6.1", "NIST 800-53 AC-6", "CIS AWS 1.16"],
  },
  {
    pattern: /^iam:passrole$/i,
    ruleId: "MG-IAM-002",
    title: "Unscoped iam:PassRole Privilege Escalation",
    severity: "CRITICAL",
    mechanism: "iam:PassRole",
    hint: "Add Condition StringEquals iam:PassedToService and restrict Resource ARN.",
    controls: ["SOC2 CC6.1", "NIST 800-53 AC-6"],
  },
  {
    pattern: /^sts:assumerole$/i,
    ruleId: "MG-IAM-003",
    title: "Unconstrained Cross-Account sts:AssumeRole",
    severity: "HIGH",
    mechanism: "sts:AssumeRole",
    hint: "Require aws:MultiFactorAuthPresent and sts:ExternalId condition keys.",
    controls: ["SOC2 CC6.1", "CIS AWS 1.16"],
  },
  {
    pattern:
      /^(secretsmanager:getsecretvalue|secretsmanager:\*|kms:decrypt|kms:\*)$/i,
    ruleId: "MG-DATA-001",
    title: "Broad Secrets or KMS Decryption Access",
    severity: "CRITICAL",
    mechanism: "secretsmanager:GetSecretValue",
    hint: "Restrict Resource to explicit KMS key or secret prefix ARN with kms:ViaService.",
    controls: ["SOC2 CC6.1", "NIST 800-53 SC-12"],
  },
  {
    pattern:
      /^(lambda:updatefunctioncode|iam:createpolicyversion|iam:attachrolepolicy)$/i,
    ruleId: "MG-ESC-004",
    title: "Direct Privilege Escalation Primitive",
    severity: "CRITICAL",
    mechanism: "lambda:UpdateFunctionCode",
    hint: "Remove runtime code/policy mutation permissions from workload roles.",
    controls: ["NIST 800-53 AC-6", "CIS AWS 1.16"],
  },
  {
    pattern: /^s3:(getobject|\*)$/i,
    ruleId: "MG-DATA-002",
    title: "Broad Object Storage Exfiltration Surface",
    severity: "HIGH",
    mechanism: "s3:GetObject",
    hint: "Scope S3 Resource ARN to prefix and enforce aws:PrincipalOrgID.",
    controls: ["SOC2 CC6.1"],
  },
];

/**
 * Parses AWS IAM Policy JSON or Kubernetes RBAC YAML/JSON, discovers privilege-escalation
 * primitives, synthesizes graph edges for simulation, and compiles least-privilege diffs.
 */
export class PolicyParser {
  public parseAndCompile(
    rawInput: string,
    principalName = "custom-workload-role",
    targetCrownJewelId?: string,
  ): ParsedPolicyResult {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      throw new Error(
        "Policy payload is empty. Provide valid AWS IAM JSON or Kubernetes RBAC YAML.",
      );
    }

    if (trimmed.startsWith("{")) {
      return this.parseIamJson(trimmed, principalName, targetCrownJewelId);
    }
    return this.parseK8sYaml(trimmed, principalName, targetCrownJewelId);
  }

  private parseIamJson(
    raw: string,
    principalName: string,
    targetCrownJewelId?: string,
  ): ParsedPolicyResult {
    let doc: IamPolicyDocument;
    try {
      doc = JSON.parse(raw) as IamPolicyDocument;
    } catch {
      throw new Error("Invalid JSON syntax in IAM policy document.");
    }

    const statements = Array.isArray(doc.Statement)
      ? doc.Statement
      : doc.Statement
        ? [doc.Statement]
        : [];

    if (statements.length === 0) {
      throw new Error("IAM policy must contain at least one Statement entry.");
    }

    const findings: PolicyFinding[] = [];
    const synthesizedNodes: GraphNode[] = [];
    const synthesizedEdges: GraphEdge[] = [];
    const synthesizedPatches: RemediationPatch[] = [];

    const customNodeId = `custom-${this.slugify(principalName)}`;
    synthesizedNodes.push({
      id: customNodeId,
      label: principalName,
      arnOrRef: `arn:aws:iam::104928174201:role/${principalName}`,
      kind: "iam_role",
      provider: "aws",
      accountOrNamespace: "aws-prod-app",
      tier: 1,
      isEntryPoint: true,
      isCrownJewel: false,
      privilegeLevel: 6,
      metadata: {
        owner: "security-simulation",
        environment: "production",
        findingsCount: 0,
        description: "Injected principal from live IAM Policy Analyzer.",
      },
    });

    const hardenedStatements: IamStatement[] = [];

    statements.forEach((stmt, index) => {
      if ((stmt.Effect ?? "Allow").toLowerCase() !== "allow") {
        hardenedStatements.push(stmt);
        return;
      }

      const actions = this.toStringArray(stmt.Action);
      const resources = this.toStringArray(stmt.Resource);
      const hasWildcardResource = resources.some(
        (r) => r === "*" || r.endsWith(":*"),
      );
      const hasCondition = Boolean(
        stmt.Condition && Object.keys(stmt.Condition).length > 0,
      );

      if (stmt.NotAction) {
        findings.push({
          id: `custom-notaction-${index}`,
          ruleId: "MG-IAM-009",
          title: "Anti-pattern NotAction Grant Detected",
          severity: "HIGH",
          principalOrResource: principalName,
          mechanism: "iam:AttachRolePolicy",
          description:
            "Using NotAction implicitly grants every current and future AWS service action not excluded.",
          remediationHint:
            "Convert NotAction into an explicit Allow Action list.",
          complianceControls: ["SOC2 CC6.1", "NIST 800-53 AC-6"],
        });
      }

      const safeActions: string[] = [];
      for (const action of actions) {
        const matchedRule = HIGH_RISK_ACTIONS.find((rule) =>
          rule.pattern.test(action.trim()),
        );
        if (matchedRule || (hasWildcardResource && !hasCondition)) {
          const severity: RiskSeverity = matchedRule
            ? matchedRule.severity
            : hasWildcardResource
              ? "HIGH"
              : "MEDIUM";
          const mechanism = matchedRule?.mechanism ?? "sts:AssumeRole";
          const findingId = `custom-f-${index}-${this.slugify(action)}`;

          findings.push({
            id: findingId,
            ruleId: matchedRule?.ruleId ?? "MG-IAM-005",
            title:
              matchedRule?.title ?? `Unbounded Resource Scope on ${action}`,
            severity,
            principalOrResource: `${principalName} (${action})`,
            mechanism,
            description: `Statement #${index + 1} allows "${action}" on "${resources.join(", ") || "*"}" ${hasCondition ? "with conditions" : "without conditional guardrails"}.`,
            remediationHint:
              matchedRule?.hint ??
              'Replace Resource "*" with explicit scoped ARN and require MFA / Org boundary.',
            complianceControls: matchedRule?.controls ?? ["SOC2 CC6.1"],
          });

          if (targetCrownJewelId) {
            const edgeId = `custom-edge-${index}-${this.slugify(action)}`;
            const patchId = `custom-patch-${index}-${this.slugify(action)}`;
            synthesizedEdges.push({
              id: edgeId,
              source: customNodeId,
              target: targetCrownJewelId,
              mechanism,
              actionSummary: action,
              resourceScope: resources.join(", ") || "*",
              wildcardScore: hasWildcardResource ? 0.95 : 0.45,
              conditions: {
                mfaRequired: hasCondition,
                externalIdRequired: false,
                sourceIpRestricted: false,
                resourceScoped: !hasWildcardResource,
              },
              friction: severity === "CRITICAL" ? 2 : 4,
              severity,
              patchId,
              rationale: `Injected from parsed statement #${index + 1}: ${action} on ${resources.join(", ") || "*"}`,
            });

            synthesizedPatches.push({
              id: patchId,
              title: `Restrict ${action} on ${principalName}`,
              targetEdgeId: edgeId,
              targetNodeId: customNodeId,
              severity,
              complianceControls: matchedRule?.controls ?? ["SOC2 CC6.1"],
              impactSummary: `Scoping ${action} and enforcing MFA severs injected privilege path.`,
              format: "iam-json",
              beforeSnippet: JSON.stringify(stmt, null, 2),
              afterSnippet: JSON.stringify(
                {
                  Sid: stmt.Sid ?? `LeastPrivilegeStmt${index + 1}`,
                  Effect: "Allow",
                  Action:
                    action === "*"
                      ? ["s3:GetObject", "kms:DescribeKey"]
                      : [action],
                  Resource: this.suggestScopedResource(action),
                  Condition: {
                    Bool: { "aws:MultiFactorAuthPresent": "true" },
                  },
                },
                null,
                2,
              ),
              effect: {
                action: "harden_edge",
                newFriction: 9,
                newResourceScope: this.suggestScopedResource(action),
                enforceMfa: true,
                enforceResourceScoped: true,
              },
            });
          }

          if (action === "*" || action === "iam:*") {
            safeActions.push("sts:GetCallerIdentity", "kms:DescribeKey");
          } else if (action.toLowerCase() !== "iam:passrole") {
            safeActions.push(action);
          }
        } else {
          safeActions.push(action);
        }
      }

      hardenedStatements.push({
        Sid: stmt.Sid ?? `ScopedStatement${index + 1}`,
        Effect: "Allow",
        Action: Array.from(
          new Set(
            safeActions.length > 0 ? safeActions : ["sts:GetCallerIdentity"],
          ),
        ),
        Resource: hasWildcardResource
          ? this.suggestScopedResource(actions[0] ?? "s3:GetObject")
          : stmt.Resource,
        Condition: {
          ...(stmt.Condition ?? {}),
          Bool: { "aws:MultiFactorAuthPresent": "true" },
          StringEquals: { "aws:PrincipalOrgID": "o-meshguard01" },
        },
      });
    });

    synthesizedNodes[0].metadata.findingsCount = findings.length;

    const leastPrivilegeJson = JSON.stringify(
      {
        Version: doc.Version ?? "2012-10-17",
        Statement: hardenedStatements,
      },
      null,
      2,
    );

    const terraformHcl = this.buildTerraformHcl(
      principalName,
      hardenedStatements,
    );
    const riskScore = this.computePolicyRiskScore(findings);

    return {
      format: "iam-json",
      statementCount: statements.length,
      findings,
      synthesizedEdges,
      synthesizedNodes,
      synthesizedPatches,
      leastPrivilegeJson,
      terraformHcl,
      riskScore,
    };
  }

  private parseK8sYaml(
    raw: string,
    principalName: string,
    targetCrownJewelId?: string,
  ): ParsedPolicyResult {
    let parsed: unknown;
    try {
      parsed = yaml.load(raw);
    } catch {
      throw new Error("Invalid YAML syntax in Kubernetes RBAC manifest.");
    }

    if (!parsed || typeof parsed !== "object") {
      throw new Error(
        "YAML document must represent a Kubernetes Role or ClusterRole object.",
      );
    }

    const doc = parsed as K8sRbacDocument;
    const rules = doc.rules ?? [];
    const roleName = doc.metadata?.name ?? principalName;
    const namespace = doc.metadata?.namespace ?? "default";

    const findings: PolicyFinding[] = [];
    const synthesizedNodes: GraphNode[] = [];
    const synthesizedEdges: GraphEdge[] = [];
    const synthesizedPatches: RemediationPatch[] = [];

    const customNodeId = `custom-k8s-${this.slugify(roleName)}`;
    synthesizedNodes.push({
      id: customNodeId,
      label: `k8s:${roleName}`,
      arnOrRef: `k8s://${namespace}/${doc.kind ?? "Role"}/${roleName}`,
      kind: "k8s_rbac",
      provider: "kubernetes",
      accountOrNamespace: `eks:${namespace}`,
      tier: 1,
      isEntryPoint: true,
      isCrownJewel: false,
      privilegeLevel: 7,
      metadata: {
        owner: "platform-security",
        environment: "production",
        findingsCount: 0,
        description: "Injected Kubernetes RBAC policy from live YAML Analyzer.",
      },
    });

    const hardenedRules: K8sRule[] = [];

    if (doc.roleRef?.name === "cluster-admin") {
      findings.push({
        id: "custom-k8s-cluster-admin",
        ruleId: "MG-K8S-001",
        title: "Binding Grants cluster-admin Superuser",
        severity: "CRITICAL",
        principalOrResource: roleName,
        mechanism: "k8s:Impersonate",
        description:
          "RoleBinding/ClusterRoleBinding references built-in cluster-admin ClusterRole.",
        remediationHint:
          "Bind a namespaced Role limited to explicit pods/deployments verbs.",
        complianceControls: ["SOC2 CC6.1", "NIST 800-53 AC-6"],
      });
    }

    rules.forEach((rule, idx) => {
      const resources = rule.resources ?? [];
      const verbs = rule.verbs ?? [];
      const hasWildcardVerb = verbs.includes("*");
      const hasWildcardRes = resources.includes("*");
      const accessesSecrets = resources.some(
        (r) => r === "secrets" || r === "*",
      );
      const canExecOrEscalate =
        resources.some((r) =>
          ["pods/exec", "clusterroles", "rolebindings"].includes(r),
        ) || verbs.some((v) => ["impersonate", "escalate", "bind"].includes(v));

      if (
        hasWildcardVerb ||
        hasWildcardRes ||
        accessesSecrets ||
        canExecOrEscalate
      ) {
        const severity: RiskSeverity =
          hasWildcardRes || canExecOrEscalate ? "CRITICAL" : "HIGH";
        const mechanism = canExecOrEscalate
          ? "k8s:Impersonate"
          : accessesSecrets
            ? "secretsmanager:GetSecretValue"
            : "k8s:TokenMount";

        findings.push({
          id: `custom-k8s-rule-${idx}`,
          ruleId: canExecOrEscalate ? "MG-K8S-002" : "MG-K8S-003",
          title: `Over-permissive RBAC rule on [${resources.join(", ")}]`,
          severity,
          principalOrResource: `${namespace}/${roleName}`,
          mechanism,
          description: `Rule #${idx + 1} grants verbs [${verbs.join(", ")}] on resources [${resources.join(", ")}].`,
          remediationHint:
            "Replace wildcard verbs/resources with read-only get/list on named resourceNames.",
          complianceControls: ["SOC2 CC6.1", "NIST 800-53 AC-6"],
        });

        if (targetCrownJewelId) {
          const edgeId = `custom-k8s-edge-${idx}`;
          const patchId = `custom-k8s-patch-${idx}`;
          synthesizedEdges.push({
            id: edgeId,
            source: customNodeId,
            target: targetCrownJewelId,
            mechanism,
            actionSummary: `${verbs.join(",")} on ${resources.join(",")}`,
            resourceScope: `${namespace}/*`,
            wildcardScore: hasWildcardRes || hasWildcardVerb ? 0.92 : 0.65,
            conditions: {
              mfaRequired: false,
              externalIdRequired: false,
              sourceIpRestricted: false,
              resourceScoped: !hasWildcardRes,
            },
            friction: severity === "CRITICAL" ? 2 : 4,
            severity,
            patchId,
            rationale: `Injected from K8s RBAC rule #${idx + 1} (${verbs.join(",")} -> ${resources.join(",")})`,
          });

          synthesizedPatches.push({
            id: patchId,
            title: `Scope K8s RBAC Rule #${idx + 1} on ${roleName}`,
            targetEdgeId: edgeId,
            targetNodeId: customNodeId,
            severity,
            complianceControls: ["SOC2 CC6.1", "NIST 800-53 AC-6"],
            impactSummary:
              "Removes wildcard RBAC escalation and restricts access to named ConfigMaps.",
            format: "k8s-yaml",
            beforeSnippet: yaml.dump(rule),
            afterSnippet: yaml.dump({
              apiGroups: [""],
              resources: ["configmaps"],
              resourceNames: [`${roleName}-runtime-config`],
              verbs: ["get", "list"],
            }),
            effect: {
              action: "sever_edge",
            },
          });
        }

        hardenedRules.push({
          apiGroups: rule.apiGroups?.includes("*")
            ? [""]
            : (rule.apiGroups ?? [""]),
          resources:
            hasWildcardRes || accessesSecrets ? ["configmaps"] : resources,
          verbs: hasWildcardVerb
            ? ["get", "list"]
            : verbs.filter(
                (v) => !["impersonate", "escalate", "bind"].includes(v),
              ),
        });
      } else {
        hardenedRules.push(rule);
      }
    });

    synthesizedNodes[0].metadata.findingsCount = findings.length;

    const leastPrivilegeDoc = {
      apiVersion: doc.apiVersion ?? "rbac.authorization.k8s.io/v1",
      kind: doc.kind === "ClusterRole" ? "Role" : (doc.kind ?? "Role"),
      metadata: {
        name: `${roleName}-hardened`,
        namespace,
      },
      rules:
        hardenedRules.length > 0
          ? hardenedRules
          : [{ apiGroups: [""], resources: ["pods"], verbs: ["get"] }],
    };

    const leastPrivilegeJson = yaml.dump(leastPrivilegeDoc);
    const terraformHcl = this.buildK8sTerraformHcl(
      roleName,
      namespace,
      hardenedRules,
    );

    return {
      format: "k8s-yaml",
      statementCount: Math.max(rules.length, 1),
      findings,
      synthesizedEdges,
      synthesizedNodes,
      synthesizedPatches,
      leastPrivilegeJson,
      terraformHcl,
      riskScore: this.computePolicyRiskScore(findings),
    };
  }

  private buildTerraformHcl(
    roleName: string,
    statements: IamStatement[],
  ): string {
    const policyJson = JSON.stringify(
      { Version: "2012-10-17", Statement: statements },
      null,
      2,
    );
    return `resource "aws_iam_policy" "${this.slugify(roleName)}_least_privilege" {\n  name        = "${roleName}-least-privilege"\n  description = "Compiled by MeshGuard Least-Privilege Policy Engine"\n\n  policy = jsonencode(${policyJson})\n}`;
  }

  private buildK8sTerraformHcl(
    roleName: string,
    namespace: string,
    rules: K8sRule[],
  ): string {
    const firstRule = rules[0] ?? {
      apiGroups: [""],
      resources: ["pods"],
      verbs: ["get"],
    };
    return `resource "kubernetes_role_v1" "${this.slugify(roleName)}_hardened" {\n  metadata {\n    name      = "${roleName}-hardened"\n    namespace = "${namespace}"\n  }\n  rule {\n    api_groups = ${JSON.stringify(firstRule.apiGroups ?? [""])}\n    resources  = ${JSON.stringify(firstRule.resources ?? ["pods"])}\n    verbs      = ${JSON.stringify(firstRule.verbs ?? ["get"])}\n  }\n}`;
  }

  private computePolicyRiskScore(findings: PolicyFinding[]): number {
    if (findings.length === 0) return 8;
    const weighted = findings.reduce((acc, f) => {
      if (f.severity === "CRITICAL") return acc + 34;
      if (f.severity === "HIGH") return acc + 20;
      if (f.severity === "MEDIUM") return acc + 10;
      return acc + 4;
    }, 0);
    return Math.min(100, weighted);
  }

  private suggestScopedResource(action: string): string {
    const lower = action.toLowerCase();
    if (lower.startsWith("kms:"))
      return "arn:aws:kms:us-east-1:104928174201:key/a91f-app-data-cmk";
    if (lower.startsWith("secretsmanager:"))
      return "arn:aws:secretsmanager:us-east-1:104928174201:secret:prod/app/readonly-*";
    if (lower.startsWith("s3:"))
      return "arn:aws:s3:::meshguard-app-artifacts/releases/*";
    if (lower.startsWith("iam:"))
      return "arn:aws:iam::104928174201:role/app-scoped-worker";
    return "arn:aws:sts::104928174201:role/app-scoped-reader";
  }

  private toStringArray(val?: string | string[]): string[] {
    if (!val) return [];
    return Array.isArray(val) ? val : [val];
  }

  private slugify(input: string): string {
    return (
      input
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || "principal"
    );
  }
}
