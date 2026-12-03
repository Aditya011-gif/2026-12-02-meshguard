import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { AnalyzeTopologyDto, CreateSnapshotDto, ParsePolicyDto } from "./dto";
import { MeshGuardService } from "./meshguard.service";

@Controller("api")
export class MeshGuardController {
  constructor(
    @Inject(MeshGuardService)
    private readonly meshGuardService: MeshGuardService,
  ) {}

  @Get("health")
  public health() {
    return this.meshGuardService.getHealth();
  }

  @Get("topologies")
  public listTopologies() {
    return { items: this.meshGuardService.listTopologies() };
  }

  @Get("topologies/:id/analyze")
  public analyzeById(
    @Param("id") id: string,
    @Query("patches") patchesCsv?: string,
  ) {
    const appliedPatchIds = patchesCsv
      ? patchesCsv
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    return this.meshGuardService.analyze({ topologyId: id, appliedPatchIds });
  }

  @Post("analyze")
  @HttpCode(HttpStatus.OK)
  public analyze(@Body() dto: AnalyzeTopologyDto) {
    return this.meshGuardService.analyze(dto);
  }

  @Post("policy/parse")
  @HttpCode(HttpStatus.OK)
  public parsePolicy(@Body() dto: ParsePolicyDto) {
    return this.meshGuardService.parsePolicy(dto);
  }

  @Post("export/sarif")
  @HttpCode(HttpStatus.OK)
  public exportSarif(@Body() dto: AnalyzeTopologyDto) {
    return this.meshGuardService.buildSarifReport(dto);
  }

  @Get("snapshots")
  public listSnapshots() {
    return { items: this.meshGuardService.listSnapshots() };
  }

  @Post("snapshots")
  @HttpCode(HttpStatus.CREATED)
  public createSnapshot(@Body() dto: CreateSnapshotDto) {
    return this.meshGuardService.createSnapshot(dto);
  }

  @Delete("snapshots/:id")
  public deleteSnapshot(@Param("id") id: string) {
    return this.meshGuardService.deleteSnapshot(id);
  }

  @Get("openapi.json")
  public openApiSpec() {
    return {
      openapi: "3.1.0",
      info: {
        title: "MeshGuard IAM Blast-Radius API",
        version: "1.0.0",
        description:
          "REST API for Zero-Trust IAM graph analysis, lateral-movement solving, policy parsing, and SARIF export.",
      },
      paths: {
        "/api/health": {
          get: { summary: "Health & SQLite persistence status" },
        },
        "/api/topologies": {
          get: { summary: "List enterprise IAM & Kubernetes topologies" },
        },
        "/api/analyze": {
          post: { summary: "Simulate attack paths and patch impact" },
        },
        "/api/policy/parse": {
          post: {
            summary: "Parse AWS IAM JSON or K8s RBAC YAML & compile HCL",
          },
        },
        "/api/export/sarif": {
          post: { summary: "Export SARIF v2.1.0 CI/CD gate report" },
        },
        "/api/snapshots": {
          get: { summary: "List audit snapshots" },
          post: { summary: "Save audit snapshot" },
        },
        "/api/snapshots/{id}": { delete: { summary: "Delete audit snapshot" } },
      },
    };
  }
}
