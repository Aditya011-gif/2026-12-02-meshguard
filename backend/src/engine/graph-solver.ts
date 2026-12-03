import {
  AnalysisSummary,
  AttackPath,
  ChokepointMetric,
  CompliancePosture,
  GraphEdge,
  GraphNode,
  PolicyFinding,
  RemediationPatch,
  RiskSeverity,
  TopologyAnalysis,
  TopologyPreset,
} from "../domain/types";

const MAX_PATH_HOPS = 6;
const MAX_PATHS_PER_ENTRY = 40;
const HARDENED_EDGE_FRICTION_THRESHOLD = 8;

/**
 * Pure algorithmic solver for Zero-Trust IAM Lateral Movement & Blast-Radius Analysis.
 *
 * Computes bounded simple attack paths from perimeter entry points to crown jewels,
 * ranks chokepoint edges by path coverage centrality, and simulates least-privilege
 * patch graphs in O(V + E * paths) deterministic time.
 */
export class GraphSolver {
  /**
   * Executes full blast-radius simulation on a topology given a set of applied patch IDs.
   */
  public analyze(
    topology: TopologyPreset,
    appliedPatchIds: string[] = [],
    extraNodes: GraphNode[] = [],
    extraEdges: GraphEdge[] = [],
    extraPatches: RemediationPatch[] = [],
    extraFindings: PolicyFinding[] = [],
  ): TopologyAnalysis {
    const patchSet = new Set(appliedPatchIds);
    const allNodes = this.mergeUniqueNodes(topology.nodes, extraNodes);
    const allPatches = this.mergeUniquePatches(topology.patches, extraPatches);
    const rawEdges = this.mergeUniqueEdges(topology.edges, extraEdges);

    const nodeMap = new Map<string, GraphNode>(allNodes.map((n) => [n.id, n]));
    const patchById = new Map<string, RemediationPatch>(
      allPatches.map((p) => [p.id, p]),
    );

    const severedEdgeIds: string[] = [];
    const hardenedEdgeIds: string[] = [];
    const effectiveEdges: GraphEdge[] = [];

    for (const edge of rawEdges) {
      const matchingPatch = edge.patchId
        ? patchById.get(edge.patchId)
        : undefined;
      if (matchingPatch && patchSet.has(matchingPatch.id)) {
        if (matchingPatch.effect.action === "sever_edge") {
          severedEdgeIds.push(edge.id);
          continue;
        }
        hardenedEdgeIds.push(edge.id);
        const hardenedEdge: GraphEdge = {
          ...edge,
          friction: matchingPatch.effect.newFriction ?? 9,
          resourceScope:
            matchingPatch.effect.newResourceScope ?? edge.resourceScope,
          wildcardScore: 0.05,
          severity: "LOW",
          conditions: {
            ...edge.conditions,
            mfaRequired:
              matchingPatch.effect.enforceMfa ?? edge.conditions.mfaRequired,
            resourceScoped:
              matchingPatch.effect.enforceResourceScoped ??
              edge.conditions.resourceScoped,
          },
        };
        if (hardenedEdge.friction < HARDENED_EDGE_FRICTION_THRESHOLD) {
          effectiveEdges.push(hardenedEdge);
        } else {
          // High-friction guarded edges break unauthenticated lateral movement
          severedEdgeIds.push(edge.id);
        }
      } else {
        effectiveEdges.push(edge);
      }
    }

    const adjacency = this.buildAdjacency(effectiveEdges);
    const entryNodes = allNodes.filter((n) => n.isEntryPoint);
    const crownJewels = allNodes.filter((n) => n.isCrownJewel);

    const attackPaths = this.findAttackPaths(entryNodes, nodeMap, adjacency);
    const chokepoints = this.computeChokepoints(
      attackPaths,
      effectiveEdges,
      nodeMap,
    );
    const findings = this.deriveActiveFindings(
      effectiveEdges,
      nodeMap,
      extraFindings,
    );
    const summary = this.computeSummary(
      allNodes,
      rawEdges,
      effectiveEdges,
      severedEdgeIds,
      crownJewels,
      attackPaths,
      findings,
    );

    return {
      topologyId: topology.id,
      topologyName: topology.name,
      appliedPatchIds: Array.from(patchSet),
      nodes: allNodes,
      edges: rawEdges,
      severedEdgeIds,
      hardenedEdgeIds,
      attackPaths,
      chokepoints,
      patches: allPatches,
      findings,
      summary,
      analyzedAt: new Date().toISOString(),
    };
  }

  private buildAdjacency(edges: GraphEdge[]): Map<string, GraphEdge[]> {
    const adj = new Map<string, GraphEdge[]>();
    for (const edge of edges) {
      const list = adj.get(edge.source) ?? [];
      list.push(edge);
      adj.set(edge.source, list);
    }
    return adj;
  }

  private findAttackPaths(
    entryNodes: GraphNode[],
    nodeMap: Map<string, GraphNode>,
    adjacency: Map<string, GraphEdge[]>,
  ): AttackPath[] {
    const discovered: AttackPath[] = [];

    for (const entry of entryNodes) {
      let entryPathCount = 0;
      const visited = new Set<string>([entry.id]);

      const dfs = (
        currentId: string,
        pathNodes: string[],
        pathEdges: GraphEdge[],
        frictionSum: number,
      ): void => {
        if (entryPathCount >= MAX_PATHS_PER_ENTRY) {
          return;
        }
        const currentNode = nodeMap.get(currentId);
        if (currentNode?.isCrownJewel && pathEdges.length > 0) {
          entryPathCount += 1;
          discovered.push(
            this.buildAttackPath(
              entry.id,
              currentId,
              pathNodes,
              pathEdges,
              frictionSum,
              nodeMap,
            ),
          );
          return;
        }
        if (pathEdges.length >= MAX_PATH_HOPS) {
          return;
        }

        const outgoing = adjacency.get(currentId) ?? [];
        for (const edge of outgoing) {
          if (visited.has(edge.target)) {
            continue;
          }
          visited.add(edge.target);
          dfs(
            edge.target,
            [...pathNodes, edge.target],
            [...pathEdges, edge],
            frictionSum + edge.friction,
          );
          visited.delete(edge.target);
        }
      };

      dfs(entry.id, [entry.id], [], 0);
    }

    return discovered.sort(
      (a, b) => b.exploitabilityScore - a.exploitabilityScore,
    );
  }

  private buildAttackPath(
    entryNodeId: string,
    crownJewelId: string,
    nodeIds: string[],
    edges: GraphEdge[],
    totalFriction: number,
    nodeMap: Map<string, GraphNode>,
  ): AttackPath {
    const hopCount = edges.length;
    const avgFriction = totalFriction / Math.max(hopCount, 1);
    const wildcardBonus =
      edges.reduce((acc, edge) => acc + edge.wildcardScore, 0) /
      Math.max(hopCount, 1);

    const rawScore =
      100 - avgFriction * 9.5 - (hopCount - 1) * 5 + wildcardBonus * 18;
    const exploitabilityScore = Math.max(
      12,
      Math.min(99, Math.round(rawScore)),
    );

    const severity: RiskSeverity =
      exploitabilityScore >= 80
        ? "CRITICAL"
        : exploitabilityScore >= 60
          ? "HIGH"
          : exploitabilityScore >= 38
            ? "MEDIUM"
            : "LOW";

    const steps = edges.map((edge) => {
      const targetLabel = nodeMap.get(edge.target)?.label ?? edge.target;
      return `${edge.mechanism} -> ${targetLabel}`;
    });

    const entryLabel = nodeMap.get(entryNodeId)?.label ?? entryNodeId;
    const narrative = `${entryLabel} pivots via ${steps.join(" -> ")}`;

    return {
      id: `path-${entryNodeId}-${crownJewelId}-${edges.map((e) => e.id).join("_")}`,
      entryNodeId,
      crownJewelId,
      nodeIds,
      edgeIds: edges.map((e) => e.id),
      hopCount,
      totalFriction,
      exploitabilityScore,
      severity,
      narrative,
    };
  }

  private computeChokepoints(
    attackPaths: AttackPath[],
    effectiveEdges: GraphEdge[],
    nodeMap: Map<string, GraphNode>,
  ): ChokepointMetric[] {
    if (attackPaths.length === 0) {
      return [];
    }

    const edgeCounter = new Map<string, number>();
    for (const path of attackPaths) {
      for (const edgeId of path.edgeIds) {
        edgeCounter.set(edgeId, (edgeCounter.get(edgeId) ?? 0) + 1);
      }
    }

    const edgeLookup = new Map<string, GraphEdge>(
      effectiveEdges.map((e) => [e.id, e]),
    );
    const metrics: ChokepointMetric[] = [];

    for (const [edgeId, count] of edgeCounter.entries()) {
      const edge = edgeLookup.get(edgeId);
      if (!edge) continue;
      metrics.push({
        edgeId,
        sourceLabel: nodeMap.get(edge.source)?.label ?? edge.source,
        targetLabel: nodeMap.get(edge.target)?.label ?? edge.target,
        mechanism: edge.mechanism,
        pathsTraversed: count,
        coveragePercent: Math.round((count / attackPaths.length) * 100),
        patchId: edge.patchId,
        severity: edge.severity,
      });
    }

    return metrics.sort(
      (a, b) =>
        b.pathsTraversed - a.pathsTraversed ||
        b.coveragePercent - a.coveragePercent,
    );
  }

  private deriveActiveFindings(
    effectiveEdges: GraphEdge[],
    nodeMap: Map<string, GraphNode>,
    extraFindings: PolicyFinding[],
  ): PolicyFinding[] {
    const findings: PolicyFinding[] = [...extraFindings];

    for (const edge of effectiveEdges) {
      if (edge.severity === "LOW") continue;
      const sourceLabel = nodeMap.get(edge.source)?.label ?? edge.source;
      const targetLabel = nodeMap.get(edge.target)?.label ?? edge.target;

      const missingGuards: string[] = [];
      if (!edge.conditions.mfaRequired) missingGuards.push("MFA");
      if (!edge.conditions.resourceScoped)
        missingGuards.push("Resource ARN scoping");
      if (edge.wildcardScore >= 0.7)
        missingGuards.push("Wildcard action restriction");

      findings.push({
        id: `finding-${edge.id}`,
        ruleId: edge.wildcardScore >= 0.7 ? "MG-IAM-001" : "MG-LAT-004",
        title: `${edge.mechanism} lateral pivot from ${sourceLabel}`,
        severity: edge.severity,
        principalOrResource: `${sourceLabel} -> ${targetLabel}`,
        mechanism: edge.mechanism,
        description: `${edge.rationale}. Missing guardrails: ${missingGuards.join(", ") || "Least-privilege boundary"}.`,
        remediationHint: `Scope ${edge.actionSummary} to explicit target ARN and enforce conditional boundary.`,
        complianceControls:
          edge.severity === "CRITICAL"
            ? ["SOC2 CC6.1", "NIST 800-53 AC-6", "CIS AWS 1.16"]
            : ["SOC2 CC6.1", "NIST 800-53 AC-6"],
      });
    }

    return findings;
  }

  private computeSummary(
    allNodes: GraphNode[],
    rawEdges: GraphEdge[],
    effectiveEdges: GraphEdge[],
    severedEdgeIds: string[],
    crownJewels: GraphNode[],
    attackPaths: AttackPath[],
    findings: PolicyFinding[],
  ): AnalysisSummary {
    const reachableSet = new Set(attackPaths.map((p) => p.crownJewelId));
    const reachableCrownJewels = reachableSet.size;
    const criticalPathCount = attackPaths.filter(
      (p) => p.severity === "CRITICAL",
    ).length;

    const crownRatio =
      crownJewels.length > 0 ? reachableCrownJewels / crownJewels.length : 0;
    const maxExploit = attackPaths.reduce(
      (max, p) => Math.max(max, p.exploitabilityScore),
      0,
    );
    const edgeWildcardAvg =
      effectiveEdges.length > 0
        ? effectiveEdges.reduce((sum, e) => sum + e.wildcardScore, 0) /
          effectiveEdges.length
        : 0;

    const blastRadiusScore =
      attackPaths.length === 0
        ? Math.round(edgeWildcardAvg * 14)
        : Math.min(
            100,
            Math.round(
              crownRatio * 48 +
                maxExploit * 0.36 +
                Math.min(attackPaths.length * 3, 16),
            ),
          );

    const bestPathFriction =
      attackPaths.length > 0
        ? Math.min(...attackPaths.map((p) => p.totalFriction))
        : 30;
    const meanTimeToCompromiseMinutes =
      attackPaths.length === 0
        ? 0
        : Math.max(4, Math.round(bestPathFriction * 3.5));

    const compliance = this.computeCompliance(
      blastRadiusScore,
      reachableCrownJewels,
      findings,
    );

    return {
      blastRadiusScore,
      totalNodes: allNodes.length,
      totalEdges: rawEdges.length,
      activeEdges: effectiveEdges.length,
      severedEdges: severedEdgeIds.length,
      totalAttackPaths: attackPaths.length,
      reachableCrownJewels,
      totalCrownJewels: crownJewels.length,
      criticalPathCount,
      meanTimeToCompromiseMinutes,
      compliance,
    };
  }

  private computeCompliance(
    blastRadiusScore: number,
    reachableCrownJewels: number,
    findings: PolicyFinding[],
  ): CompliancePosture[] {
    const criticalCount = findings.filter(
      (f) => f.severity === "CRITICAL",
    ).length;
    const highCount = findings.filter((f) => f.severity === "HIGH").length;

    const soc2Score = Math.max(
      18,
      Math.min(
        100,
        100 - criticalCount * 16 - highCount * 7 - reachableCrownJewels * 8,
      ),
    );
    const nistScore = Math.max(
      15,
      Math.min(
        100,
        100 - Math.round(blastRadiusScore * 0.72) - criticalCount * 5,
      ),
    );
    const cisScore = Math.max(
      20,
      Math.min(100, 100 - criticalCount * 14 - highCount * 8),
    );

    return [
      this.buildComplianceItem("SOC2 CC6.1", soc2Score, 12),
      this.buildComplianceItem("NIST 800-53 AC-6", nistScore, 16),
      this.buildComplianceItem("CIS AWS 1.16", cisScore, 10),
    ];
  }

  private buildComplianceItem(
    framework: CompliancePosture["framework"],
    score: number,
    totalControls: number,
  ): CompliancePosture {
    const passingControls = Math.round((score / 100) * totalControls);
    const status: CompliancePosture["status"] =
      score >= 85 ? "PASS" : score >= 58 ? "AT_RISK" : "FAIL";
    return { framework, score, passingControls, totalControls, status };
  }

  private mergeUniqueNodes(base: GraphNode[], extra: GraphNode[]): GraphNode[] {
    const map = new Map<string, GraphNode>();
    for (const node of [...base, ...extra]) {
      map.set(node.id, node);
    }
    return Array.from(map.values());
  }

  private mergeUniqueEdges(base: GraphEdge[], extra: GraphEdge[]): GraphEdge[] {
    const map = new Map<string, GraphEdge>();
    for (const edge of [...base, ...extra]) {
      map.set(edge.id, edge);
    }
    return Array.from(map.values());
  }

  private mergeUniquePatches(
    base: RemediationPatch[],
    extra: RemediationPatch[],
  ): RemediationPatch[] {
    const map = new Map<string, RemediationPatch>();
    for (const patch of [...base, ...extra]) {
      map.set(patch.id, patch);
    }
    return Array.from(map.values());
  }
}
