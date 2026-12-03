<script lang="ts">
  import { Save, Trash2, Download, ShieldCheck, History, RotateCw, FileText } from 'lucide-svelte';
  import type { SnapshotRecord, TopologyAnalysis } from '../types';
  import { toastStore } from '../stores/toast.svelte';

  let {
    analysis,
    snapshots = [],
    loadingSnapshots = false,
    onSaveSnapshot,
    onRestoreSnapshot,
    onDeleteSnapshot,
    onDownloadSarif,
  }: {
    analysis: TopologyAnalysis;
    snapshots: SnapshotRecord[];
    loadingSnapshots: boolean;
    onSaveSnapshot: (name: string) => Promise<void>;
    onRestoreSnapshot: (snap: SnapshotRecord) => void;
    onDeleteSnapshot: (id: string) => Promise<void>;
    onDownloadSarif: () => Promise<void>;
  } = $props();

  let snapshotName = $state('');
  let saving = $state(false);

  async function handleSave() {
    const label =
      snapshotName.trim() ||
      `${analysis.topologyName} (${analysis.appliedPatchIds.length} patches)`;
    saving = true;
    try {
      await onSaveSnapshot(label);
      snapshotName = '';
    } finally {
      saving = false;
    }
  }

  function downloadMarkdownAudit() {
    const lines = [
      `# MeshGuard Security Audit Report — ${analysis.topologyName}`,
      ``,
      `- **Analyzed At:** ${analysis.analyzedAt}`,
      `- **Blast Radius Score:** ${analysis.summary.blastRadiusScore}/100`,
      `- **Reachable Crown Jewels:** ${analysis.summary.reachableCrownJewels}/${analysis.summary.totalCrownJewels}`,
      `- **Active Attack Paths:** ${analysis.summary.totalAttackPaths}`,
      `- **Applied Patches:** ${analysis.appliedPatchIds.length}`,
      ``,
      `## Compliance Posture`,
      ...analysis.summary.compliance.map(
        (c) => `- **${c.framework}:** ${c.score}% (${c.passingControls}/${c.totalControls} controls, ${c.status})`,
      ),
      ``,
      `## Top Chokepoints`,
      ...(analysis.chokepoints.length > 0
        ? analysis.chokepoints.map(
            (cp) => `- \`${cp.mechanism}\` (${cp.sourceLabel} -> ${cp.targetLabel}): traverses ${cp.coveragePercent}% of paths`,
          )
        : ['- None (Zero reachable crown jewels)']),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meshguard-audit-${analysis.topologyId}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toastStore.push('Markdown Audit Report downloaded', 'success');
  }
</script>

<div class="space-y-6">
  <!-- Compliance Frameworks -->
  <div class="grid gap-4 md:grid-cols-3">
    {#each analysis.summary.compliance as comp (comp.framework)}
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div class="flex items-center justify-between">
          <span class="font-mono text-xs font-bold text-slate-900 dark:text-white">
            {comp.framework}
          </span>
          <span
            class={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
              comp.status === 'PASS'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : comp.status === 'AT_RISK'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
            }`}
          >
            {comp.status}
          </span>
        </div>
        <div class="mt-3 flex items-baseline justify-between">
          <span class="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {comp.score}%
          </span>
          <span class="text-xs text-slate-500 dark:text-slate-400">
            {comp.passingControls}/{comp.totalControls} controls
          </span>
        </div>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            class={`h-full rounded-full transition-all duration-500 ${
              comp.score >= 85
                ? 'bg-emerald-500'
                : comp.score >= 58
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
            }`}
            style={`width: ${comp.score}%`}
          ></div>
        </div>
      </div>
    {/each}
  </div>

  <!-- Save Snapshot & Export Controls -->
  <div class="grid gap-5 lg:grid-cols-12">
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/90">
      <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">
        Save Audit Snapshot to SQLite Ledger
      </h3>
      <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Capture the current blast-radius score ({analysis.summary.blastRadiusScore}/100) and applied
        patch state for audit comparison.
      </p>

      <div class="mt-4 flex gap-2">
        <input
          bind:value={snapshotName}
          type="text"
          placeholder="e.g. Post-Chokepoint Patch Review"
          class="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <button
          type="button"
          disabled={saving}
          onclick={handleSave}
          class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          <Save class="h-3.5 w-3.5" />
          <span>{saving ? 'Saving...' : 'Save'}</span>
        </button>
      </div>

      <div class="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          CI/CD &amp; Executive Exports
        </p>
        <div class="mt-2.5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onclick={onDownloadSarif}
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download class="h-3.5 w-3.5 text-indigo-500" />
            <span>Export SARIF v2.1.0</span>
          </button>

          <button
            type="button"
            onclick={downloadMarkdownAudit}
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileText class="h-3.5 w-3.5 text-emerald-500" />
            <span>Export Audit Markdown</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Snapshot History Table -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/90">
      <div class="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
        <div class="flex items-center gap-2">
          <History class="h-4 w-4 text-indigo-500" />
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">
            Saved Audit Snapshots
          </h3>
        </div>
        <span class="font-mono text-xs text-slate-500 dark:text-slate-400">
          {snapshots.length} record(s)
        </span>
      </div>

      {#if loadingSnapshots}
        <div class="mt-4 space-y-2.5">
          <div class="skeleton-shimmer h-14 rounded-xl"></div>
          <div class="skeleton-shimmer h-14 rounded-xl"></div>
        </div>
      {:else if snapshots.length === 0}
        <div class="py-12 text-center">
          <ShieldCheck class="mx-auto h-8 w-8 text-slate-400" />
          <p class="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            No Audit Snapshots Saved Yet
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Save a baseline snapshot before and after applying least-privilege patches to compare
            blast-radius reduction.
          </p>
        </div>
      {:else}
        <div class="mt-3 space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {#each snapshots as snap (snap.id)}
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-slate-900 dark:text-white">{snap.name}</span>
                  <span
                    class={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      snap.blastRadiusScore >= 60
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    }`}
                  >
                    Score {snap.blastRadiusScore}/100
                  </span>
                </div>
                <p class="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {snap.topologyName} · {snap.totalAttackPaths} paths · {snap.appliedPatchIds.length} patches
                </p>
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  onclick={() => onRestoreSnapshot(snap)}
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCw class="h-3 w-3" /> Restore
                </button>
                <button
                  type="button"
                  onclick={() => onDeleteSnapshot(snap.id)}
                  aria-label={`Delete snapshot ${snap.name}`}
                  class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
