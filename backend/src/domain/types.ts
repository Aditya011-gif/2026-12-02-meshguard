/**
 * Core domain types for MeshGuard Zero-Trust IAM Blast-Radius Graph Engine.
 */

export type NodeKind =
  "entry_point" | "workload" | "iam_role" | "k8s_rbac" | "crown_jewel";

export type ProviderKind = "aws" | "kubernetes" | "gcp" | "github";

export type RiskSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export type EdgeMechanism =
  | "sts:AssumeRole"
  | "iam:PassRole"
  | "iam:AttachRolePolicy"
  | "k8s:TokenMount"
  | "k8s:Impersonate"
  | "kms:Decrypt"
  | "secretsmanager:GetSecretValue"
  | "rds:Connect"
  | "s3:GetObject"
  | "lambda:UpdateFunctionCode"
  | "oidc:AssumeRoleWithWebIdentity";

export interface EdgeCondition {
  mfaRequired: boolean;
  externalIdRequired: boolean;
  sourceIpRestricted: boolean;
  resourceScoped: boolean;
}

export interface GraphNode {
  id: string;
  label: string;
  arnOrRef: string;
  kind: NodeKind;
  provider: ProviderKind;
  accountOrNamespace: string;
  tier: number; // 0 = perimeter/entry, 1 = compute/federation, 2 = privilege/role, 3 = crown jewel
  isEntryPoint: boolean;
  isCrownJewel: boolean;
  privilegeLevel: number; // 1 (minimal) to 10 (root/admin)
  metadata: {
    owner: string;
    environment: "production" | "staging" | "shared-services";
    findingsCount: number;
    description: string;
  };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  mechanism: EdgeMechanism | string;
  actionSummary: string;
  resourceScope: string;
  wildcardScore: number; // 0 (strictly scoped) .. 1 (full wildcard *)
  conditions: EdgeCondition;
  friction: number; // 1 (trivial exploit) .. 10 (heavily guarded)
  severity: RiskSeverity;
  patchId?: string;
  rationale: string;
}

export interface RemediationPatch {
  id: string;
  title: string;
  targetEdgeId: string;
  targetNodeId: string;
  severity: RiskSeverity;
  complianceControls: string[];
  impactSummary: string;
  format: "iam-json" | "terraform-hcl" | "k8s-yaml";
  beforeSnippet: string;
  afterSnippet: string;
  /** When applied, either removes the edge completely or raises friction & enforces guardrails */
  effect: {
    action: "sever_edge" | "harden_edge";
    newFriction?: number;
    newResourceScope?: string;
    enforceMfa?: boolean;
    enforceResourceScoped?: boolean;
  };
}

export interface AttackPath {
  id: string;
  entryNodeId: string;
  crownJewelId: string;
  nodeIds: string[];
  edgeIds: string[];
  hopCount: number;
  totalFriction: number;
  exploitabilityScore: number; // 0..100 (higher = easier to exploit)
  severity: RiskSeverity;
  narrative: string;
}

export interface ChokepointMetric {
  edgeId: string;
  sourceLabel: string;
  targetLabel: string;
  mechanism: string;
  pathsTraversed: number;
  coveragePercent: number;
  patchId?: string;
  severity: RiskSeverity;
}

export interface CompliancePosture {
  framework: "SOC2 CC6.1" | "NIST 800-53 AC-6" | "CIS AWS 1.16";
  score: number; // 0..100
  passingControls: number;
  totalControls: number;
  status: "PASS" | "AT_RISK" | "FAIL";
}

export interface PolicyFinding {
  id: string;
  ruleId: string;
  title: string;
  severity: RiskSeverity;
  principalOrResource: string;
  mechanism: string;
  description: string;
  remediationHint: string;
  complianceControls: string[];
}

export interface AnalysisSummary {
  blastRadiusScore: number; // 0..100
  totalNodes: number;
  totalEdges: number;
  activeEdges: number;
  severedEdges: number;
  totalAttackPaths: number;
  reachableCrownJewels: number;
  totalCrownJewels: number;
  criticalPathCount: number;
  meanTimeToCompromiseMinutes: number;
  compliance: CompliancePosture[];
}

export interface TopologyAnalysis {
  topologyId: string;
  topologyName: string;
  appliedPatchIds: string[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  severedEdgeIds: string[];
  hardenedEdgeIds: string[];
  attackPaths: AttackPath[];
  chokepoints: ChokepointMetric[];
  patches: RemediationPatch[];
  findings: PolicyFinding[];
  summary: AnalysisSummary;
  analyzedAt: string;
}

export interface TopologyPreset {
  id: string;
  name: string;
  subtitle: string;
  industry: string;
  cloudStack: string;
  description: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  patches: RemediationPatch[];
  samplePolicyRaw: string;
  samplePolicyFormat: "iam-json" | "k8s-yaml";
}

export interface ParsedPolicyResult {
  format: "iam-json" | "k8s-yaml";
  statementCount: number;
  findings: PolicyFinding[];
  synthesizedEdges: GraphEdge[];
  synthesizedNodes: GraphNode[];
  synthesizedPatches: RemediationPatch[];
  leastPrivilegeJson: string;
  terraformHcl: string;
  riskScore: number;
}

export interface SnapshotRecord {
  id: string;
  name: string;
  topologyId: string;
  topologyName: string;
  appliedPatchIds: string[];
  blastRadiusScore: number;
  totalAttackPaths: number;
  reachableCrownJewels: number;
  summaryJson: string;
  createdAt: string;
}
