import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SnapshotRecord } from "../domain/types";

interface SqliteDatabaseLike {
  exec(sql: string): void;
  close?: () => void;
  prepare(sql: string): {
    run(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    get(...params: unknown[]): unknown;
  };
}

/**
 * Persistence repository for MeshGuard topology audit snapshots.
 * Uses Node.js built-in `node:sqlite` (`DatabaseSync`) with automatic serverless `/tmp`
 * placement and an in-memory fallback if SQLite cannot initialize in constrained sandboxes.
 */
export class SnapshotStore {
  private db: SqliteDatabaseLike | null = null;
  private memoryFallback: SnapshotRecord[] = [];
  private readonly mode: "sqlite" | "memory";

  constructor(dbPath?: string) {
    const resolvedPath = this.resolveDbPath(dbPath);
    try {
      // Dynamic require keeps TypeScript compilation clean across Node 22/24 environments
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const sqlite = require("node:sqlite") as {
        DatabaseSync: new (location: string) => SqliteDatabaseLike;
      };
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
      const instance = new sqlite.DatabaseSync(resolvedPath);
      instance.exec(`
        CREATE TABLE IF NOT EXISTS snapshots (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          topology_id TEXT NOT NULL,
          topology_name TEXT NOT NULL,
          applied_patch_ids TEXT NOT NULL,
          blast_radius_score INTEGER NOT NULL,
          total_attack_paths INTEGER NOT NULL,
          reachable_crown_jewels INTEGER NOT NULL,
          summary_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);
      this.db = instance;
      this.mode = "sqlite";
    } catch {
      this.db = null;
      this.mode = "memory";
    }
  }

  public getStorageMode(): "sqlite" | "memory" {
    return this.mode;
  }

  public close(): void {
    this.db?.close?.();
    this.db = null;
  }

  public list(): SnapshotRecord[] {
    if (!this.db) {
      return [...this.memoryFallback].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
    }
    const rows = this.db
      .prepare(
        `SELECT id, name, topology_id, topology_name, applied_patch_ids,
                blast_radius_score, total_attack_paths, reachable_crown_jewels,
                summary_json, created_at
         FROM snapshots
         ORDER BY created_at DESC
         LIMIT 50`,
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      topologyId: String(row.topology_id),
      topologyName: String(row.topology_name),
      appliedPatchIds: JSON.parse(String(row.applied_patch_ids)) as string[],
      blastRadiusScore: Number(row.blast_radius_score),
      totalAttackPaths: Number(row.total_attack_paths),
      reachableCrownJewels: Number(row.reachable_crown_jewels),
      summaryJson: String(row.summary_json),
      createdAt: String(row.created_at),
    }));
  }

  public create(input: {
    name: string;
    topologyId: string;
    topologyName: string;
    appliedPatchIds: string[];
    blastRadiusScore: number;
    totalAttackPaths: number;
    reachableCrownJewels: number;
    summaryJson: string;
  }): SnapshotRecord {
    const record: SnapshotRecord = {
      id: `snap_${crypto.randomBytes(5).toString("hex")}`,
      name: input.name.trim(),
      topologyId: input.topologyId,
      topologyName: input.topologyName,
      appliedPatchIds: input.appliedPatchIds,
      blastRadiusScore: input.blastRadiusScore,
      totalAttackPaths: input.totalAttackPaths,
      reachableCrownJewels: input.reachableCrownJewels,
      summaryJson: input.summaryJson,
      createdAt: new Date().toISOString(),
    };

    if (!this.db) {
      this.memoryFallback.unshift(record);
      return record;
    }

    this.db
      .prepare(
        `INSERT INTO snapshots (
          id, name, topology_id, topology_name, applied_patch_ids,
          blast_radius_score, total_attack_paths, reachable_crown_jewels,
          summary_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.name,
        record.topologyId,
        record.topologyName,
        JSON.stringify(record.appliedPatchIds),
        record.blastRadiusScore,
        record.totalAttackPaths,
        record.reachableCrownJewels,
        record.summaryJson,
        record.createdAt,
      );

    return record;
  }

  public remove(id: string): boolean {
    if (!this.db) {
      const prevLen = this.memoryFallback.length;
      this.memoryFallback = this.memoryFallback.filter((s) => s.id !== id);
      return this.memoryFallback.length < prevLen;
    }

    const existing = this.db
      .prepare("SELECT id FROM snapshots WHERE id = ?")
      .get(id);
    if (!existing) return false;
    this.db.prepare("DELETE FROM snapshots WHERE id = ?").run(id);
    return true;
  }

  private resolveDbPath(overridePath?: string): string {
    if (overridePath) return overridePath;
    if (process.env.MESHGUARD_DB_PATH) return process.env.MESHGUARD_DB_PATH;
    if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      return "/tmp/meshguard.db";
    }
    return path.join(process.cwd(), "data", "meshguard.db");
  }
}
