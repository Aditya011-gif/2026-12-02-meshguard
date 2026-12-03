export type NodeKind =
  "entry_point" | "workload" | "iam_role" | "k8s_rbac" | "crown_jewel";

export type ProviderKind = "aws" | "kubernetes" | "gcp" | "github";

export type RiskSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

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
  tier: number;
  isEntryPoint: boolean;
  isCrownJewel: boolean;
  privilegeLevel: number;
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
  mechanism: string;
  actionSummary: string;
  resourceScope: string;
  wildcardScore: number;
  conditions: EdgeCondition;
  friction: number;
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
  exploitabilityScore: number;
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
  score: number;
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
  blastRadiusScore: number;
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
  parsedPolicy?: ParsedPolicyResult;
}

export interface TopologySummaryItem {
  id: string;
  name: string;
  subtitle: string;
  industry: string;
  cloudStack: string;
  description: string;
  nodeCount: number;
  edgeCount: number;
  patchCount: number;
  samplePolicyFormat: "iam-json" | "k8s-yaml";
  samplePolicyRaw: string;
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
