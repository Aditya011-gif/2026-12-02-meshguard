import type {
  ParsedPolicyResult,
  SnapshotRecord,
  TopologyAnalysis,
  TopologySummaryItem,
} from "../types";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = (await response.json()) as {
        message?: string | string[];
      };
      if (Array.isArray(errBody.message)) {
        detail = errBody.message.join(", ");
      } else if (typeof errBody.message === "string") {
        detail = errBody.message;
      }
    } catch {
      // keep default HTTP status message
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getHealth: () =>
    requestJson<{
      service: string;
      status: string;
      storageMode: "sqlite" | "memory";
      topologiesLoaded: number;
    }>("/api/health"),

  listTopologies: () =>
    requestJson<{ items: TopologySummaryItem[] }>("/api/topologies"),

  analyzeTopology: (payload: {
    topologyId: string;
    appliedPatchIds: string[];
    customPolicyRaw?: string;
    customPrincipalName?: string;
    customTargetCrownJewelId?: string;
  }) =>
    requestJson<TopologyAnalysis>("/api/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  parsePolicy: (payload: {
    rawPolicy: string;
    principalName?: string;
    targetCrownJewelId?: string;
  }) =>
    requestJson<ParsedPolicyResult>("/api/policy/parse", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  exportSarif: (payload: {
    topologyId: string;
    appliedPatchIds: string[];
    customPolicyRaw?: string;
    customPrincipalName?: string;
    customTargetCrownJewelId?: string;
  }) =>
    requestJson<Record<string, unknown>>("/api/export/sarif", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listSnapshots: () =>
    requestJson<{ items: SnapshotRecord[] }>("/api/snapshots"),

  createSnapshot: (payload: {
    name: string;
    topologyId: string;
    appliedPatchIds: string[];
  }) =>
    requestJson<SnapshotRecord>("/api/snapshots", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteSnapshot: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(
      `/api/snapshots/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    ),
};
