<script lang="ts">
  import { Check, Copy, ShieldCheck, Zap, RotateCcw, Sparkles } from 'lucide-svelte';
  import type { RemediationPatch, TopologyAnalysis } from '../types';
  import { toastStore } from '../stores/toast.svelte';

  let {
    analysis,
    appliedPatchIds = [],
    onTogglePatch,
    onApplyAllPatches,
    onResetPatches,
  }: {
    analysis: TopologyAnalysis;
    appliedPatchIds: string[];
    onTogglePatch: (patchId: string) => void;
    onApplyAllPatches: () => void;
    onResetPatches: () => void;
  } = $props();

  const patchSet = $derived(new Set(appliedPatchIds));

  let activePatchId = $state<string | null>(null);

  const selectedPatch = $derived<RemediationPatch | null>(
    analysis.patches.find((p) => p.id === activePatchId) ?? analysis.patches[0] ?? null,
  );

  async function copySnippet(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toastStore.push(`${label} copied to clipboard`, 'success');
    } catch {
      toastStore.push('Clipboard permission unavailable', 'warning');
    }
  }
</script>

<div class="grid gap-5 lg:grid-cols-12">
  <!-- Left: Chokepoints & Interactive Remediation Queue -->
  <div class="space-y-4 lg:col-span-5">
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
      <div class="flex items-center justify-between gap-2">
        <div>
          <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Chokepoint Centrality
          </p>
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">
            Highest-Leverage Edges to Sever
          </h3>
        </div>
        <div class="flex items-center gap-1.5">
          {#if appliedPatchIds.length > 0}
            <button
              type="button"
              onclick={onResetPatches}
              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw class="h-3 w-3" /> Reset
            </button>
          {/if}
          {#if analysis.patches.length > 0}
            <button
              type="button"
              onclick={onApplyAllPatches}
              class="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Sparkles class="h-3 w-3" /> Sever All
            </button>
          {/if}
        </div>
      </div>

      {#if analysis.chokepoints.length === 0}
        <div class="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
          <ShieldCheck class="mx-auto h-6 w-6 text-emerald-500" />
          <p class="mt-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            Zero Reachable Crown Jewels
          </p>
          <p class="mt-0.5 text-xs text-emerald-600/80 dark:text-emerald-400/80">
            All lateral-movement chokepoints are severed or hardware-MFA guarded.
          </p>
        </div>
      {:else}
        <div class="mt-3 space-y-2">
          {#each analysis.chokepoints.slice(0, 4) as cp (cp.edgeId)}
            <div
              class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {cp.mechanism}
                </span>
                <span class="rounded-full bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                  {cp.coveragePercent}% of paths ({cp.pathsTraversed})
                </span>
              </div>
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {cp.sourceLabel} → {cp.targetLabel}
              </p>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Patch List -->
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
      <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">
        Compiled Least-Privilege Patches ({appliedPatchIds.length}/{analysis.patches.length} Active)
      </h3>

      {#if analysis.patches.length === 0}
        <p class="mt-3 text-xs text-slate-500 dark:text-slate-400">
          This baseline already satisfies least-privilege policies with no open patches required.
        </p>
      {:else}
        <div class="mt-3 space-y-2">
          {#each analysis.patches as patch (patch.id)}
            {@const isApplied = patchSet.has(patch.id)}
            {@const isSelected = selectedPatch?.id === patch.id}
            <div
              class={`flex items-start justify-between gap-3 rounded-xl border p-3 transition ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-500/5'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <button
                type="button"
                onclick={() => (activePatchId = patch.id)}
                class="min-w-0 flex-1 text-left"
              >
                <div class="flex items-center gap-1.5">
                  <span
                    class={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      isApplied
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {isApplied ? 'APPLIED' : patch.format.toUpperCase()}
                  </span>
                  <span class="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {patch.title}
                  </span>
                </div>
                <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {patch.impactSummary}
                </p>
              </button>

              <button
                type="button"
                onclick={() => onTogglePatch(patch.id)}
                aria-label={isApplied ? `Revert ${patch.title}` : `Apply ${patch.title}`}
                class={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  isApplied
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-slate-900 text-white hover:bg-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-600'
                }`}
              >
                {isApplied ? 'Applied' : 'Simulate'}
              </button>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>

  <!-- Right: Side-by-Side Policy Diff Viewer -->
  <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/90">
    {#if selectedPatch}
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5 dark:border-slate-800">
        <div>
          <div class="flex items-center gap-2">
            <span class="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
              {selectedPatch.format.toUpperCase()} DIFF
            </span>
            {#each selectedPatch.complianceControls as ctrl (ctrl)}
              <span class="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {ctrl}
              </span>
            {/each}
          </div>
          <h3 class="font-display mt-1.5 text-base font-bold text-slate-900 dark:text-white">
            {selectedPatch.title}
          </h3>
        </div>

        <button
          type="button"
          onclick={() => copySnippet(selectedPatch.afterSnippet, 'Least-privilege patch')}
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Copy class="h-3.5 w-3.5" />
          <span>Copy Patched Policy</span>
        </button>
      </div>

      <div class="mt-4 grid gap-3 md:grid-cols-2">
        <div class="overflow-hidden rounded-xl border border-rose-500/30 bg-rose-950/95 text-rose-100">
          <div class="flex items-center justify-between border-b border-rose-500/20 bg-rose-950 px-3 py-2 font-mono text-[11px] font-semibold text-rose-300">
            <span>- BEFORE (Vulnerable Grant)</span>
          </div>
          <pre class="overflow-x-auto p-3.5 font-mono text-[11.5px] leading-relaxed">{selectedPatch.beforeSnippet}</pre>
        </div>

        <div class="overflow-hidden rounded-xl border border-emerald-500/30 bg-slate-950 text-emerald-100">
          <div class="flex items-center justify-between border-b border-emerald-500/20 bg-emerald-950/60 px-3 py-2 font-mono text-[11px] font-semibold text-emerald-300">
            <span>+ AFTER (Least-Privilege Compiled)</span>
            <Check class="h-3.5 w-3.5" />
          </div>
          <pre class="overflow-x-auto p-3.5 font-mono text-[11.5px] leading-relaxed">{selectedPatch.afterSnippet}</pre>
        </div>
      </div>

      <div class="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 dark:bg-slate-950/70 dark:text-slate-300">
        <span class="font-semibold text-slate-900 dark:text-white">Blast-Radius Impact:</span>
        {selectedPatch.impactSummary}
      </div>
    {:else}
      <div class="flex h-64 flex-col items-center justify-center text-center">
        <Zap class="h-8 w-8 text-emerald-500" />
        <p class="font-display mt-2 text-base font-bold text-slate-900 dark:text-white">
          Hardened Reference Policy
        </p>
        <p class="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          No overly permissive IAM statements or wildcard Kubernetes RBAC bindings detected in this topology.
        </p>
      </div>
    {/if}
  </div>
</div>
