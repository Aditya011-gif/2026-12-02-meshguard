import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import {
  ParsedPolicyResult,
  SnapshotRecord,
  TopologyAnalysis,
  TopologyPreset,
} from "../domain/types";
import { GraphSolver } from "../engine/graph-solver";
import { PolicyParser } from "../engine/policy-parser";
import { TOPOLOGY_PRESETS } from "../engine/presets";
import { SnapshotStore } from "../infrastructure/sqlite-store";
import { AnalyzeTopologyDto, CreateSnapshotDto, ParsePolicyDto } from "./dto";

@Injectable()
export class MeshGuardService {
  private readonly solver = new GraphSolver();
  private readonly parser = new PolicyParser();
  private readonly store = new SnapshotStore();

  public getHealth() {
    return {
      service: "meshguard-api",
      status: "ok",
      version: "1.0.0",
      storageMode: this.store.getStorageMode(),
      topologiesLoaded: TOPOLOGY_PRESETS.length,
      timestamp: new Date().toISOString(),
    };
  }

  public listTopologies() {
    return TOPOLOGY_PRESETS.map((preset) => ({
      id: preset.id,
      name: preset.name,
      subtitle: preset.subtitle,
      industry: preset.industry,
      cloudStack: preset.cloudStack,
      description: preset.description,
      nodeCount: preset.nodes.length,
      edgeCount: preset.edges.length,
      patchCount: preset.patches.length,
      samplePolicyFormat: preset.samplePolicyFormat,
      samplePolicyRaw: preset.samplePolicyRaw,
    }));
  }

  public getPresetOrThrow(id: string): TopologyPreset {
    const found = TOPOLOGY_PRESETS.find((t) => t.id === id);
    if (!found) {
      throw new NotFoundException(`Topology preset "${id}" not found.`);
    }
    return found;
  }

  public analyze(
    dto: AnalyzeTopologyDto,
  ): TopologyAnalysis & { parsedPolicy?: ParsedPolicyResult } {
    const preset = this.getPresetOrThrow(dto.topologyId);
    const appliedPatchIds = dto.appliedPatchIds ?? [];

    let parsedPolicy: ParsedPolicyResult | undefined;
    if (dto.customPolicyRaw && dto.customPolicyRaw.trim().length > 0) {
      const defaultTarget =
        dto.customTargetCrownJewelId ||
        preset.nodes.find((n) => n.isCrownJewel)?.id;
      try {
        parsedPolicy = this.parser.parseAndCompile(
          dto.customPolicyRaw,
          dto.customPrincipalName?.trim() || "injected-iam-principal",
          defaultTarget,
        );
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to parse policy document.";
        throw new BadRequestException(message);
      }
    }

    const analysis = this.solver.analyze(
      preset,
      appliedPatchIds,
      parsedPolicy?.synthesizedNodes ?? [],
      parsedPolicy?.synthesizedEdges ?? [],
      parsedPolicy?.synthesizedPatches ?? [],
      parsedPolicy?.findings ?? [],
    );

    return parsedPolicy ? { ...analysis, parsedPolicy } : analysis;
  }

  public parsePolicy(dto: ParsePolicyDto): ParsedPolicyResult {
    try {
      return this.parser.parseAndCompile(
        dto.rawPolicy,
        dto.principalName?.trim() || "analyzed-principal",
        dto.targetCrownJewelId,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to parse policy document.";
      throw new BadRequestException(message);
    }
  }

  public buildSarifReport(dto: AnalyzeTopologyDto) {
    const analysis = this.analyze(dto);
    return {
      $schema:
        "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json",
      version: "2.1.0",
      runs: [
        {
          tool: {
            driver: {
              name: "MeshGuard IAM Blast-Radius Engine",
              version: "1.0.0",
              informationUri:
                "https://github.com/Aditya011-gif/2026-12-02-meshguard",
            },
          },
          results: analysis.findings.map((finding) => ({
            ruleId: finding.ruleId,
            level:
              finding.severity === "CRITICAL" || finding.severity === "HIGH"
                ? "error"
                : "warning",
            message: {
              text: `${finding.title}: ${finding.description} (${finding.remediationHint})`,
            },
            properties: {
              severity: finding.severity,
              principalOrResource: finding.principalOrResource,
              complianceControls: finding.complianceControls,
            },
          })),
        },
      ],
    };
  }

  public listSnapshots(): SnapshotRecord[] {
    return this.store.list();
  }

  public createSnapshot(dto: CreateSnapshotDto): SnapshotRecord {
    const analysis = this.analyze({
      topologyId: dto.topologyId,
      appliedPatchIds: dto.appliedPatchIds ?? [],
    });

    return this.store.create({
      name: dto.name,
      topologyId: analysis.topologyId,
      topologyName: analysis.topologyName,
      appliedPatchIds: analysis.appliedPatchIds,
      blastRadiusScore: analysis.summary.blastRadiusScore,
      totalAttackPaths: analysis.summary.totalAttackPaths,
      reachableCrownJewels: analysis.summary.reachableCrownJewels,
      summaryJson: JSON.stringify(analysis.summary),
    });
  }

  public deleteSnapshot(id: string): { deleted: boolean; id: string } {
    const removed = this.store.remove(id);
    if (!removed) {
      throw new NotFoundException(`Snapshot "${id}" not found.`);
    }
    return { deleted: true, id };
  }
}
