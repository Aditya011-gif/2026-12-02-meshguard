<script lang="ts">
  import { onMount } from 'svelte';
  import { motion } from '@humanspeak/svelte-motion';
  import {
    AlertTriangle,
    ShieldCheck,
    Clock,
    Route,
    Database,
    RefreshCw,
    Sparkles,
    RotateCcw,
    Download,
  } from 'lucide-svelte';

  import Navbar, { type AppTab } from './lib/components/Navbar.svelte';
  import HeroLanding from './lib/components/HeroLanding.svelte';
  import BlastRadiusGraph from './lib/components/BlastRadiusGraph.svelte';
  import PatchDiffWorkbench from './lib/components/PatchDiffWorkbench.svelte';
  import PolicyCompilerView from './lib/components/PolicyCompilerView.svelte';
  import AuditLedgerView from './lib/components/AuditLedgerView.svelte';
  import CommandPalette, { type CommandAction } from './lib/components/CommandPalette.svelte';
  import ToastStack from './lib/components/ToastStack.svelte';

  import { apiClient } from './lib/api/client';
  import { themeStore } from './lib/stores/theme.svelte';
  import { toastStore } from './lib/stores/toast.svelte';
  import type {
    SnapshotRecord,
    TopologyAnalysis,
    TopologySummaryItem,
  } from './lib/types';

  let activeTab = $state<AppTab>('overview');
  let paletteOpen = $state(false);
  let personaView = $state<'engineer' | 'executive'>('engineer');

  let topologies = $state<TopologySummaryItem[]>([]);
  let selectedTopologyId = $state('fintech-aws-eks');
  let appliedPatchIds = $state<string[]>([]);
  let customPolicyPayload = $state<{
    rawPolicy: string;
    principalName: string;
    targetCrownJewelId: string;
  } | null>(null);

  let analysis = $state<TopologyAnalysis | null>(null);
  let snapshots = $state<SnapshotRecord[]>([]);

  let loadingAnalysis = $state(true);
  let loadingSnapshots = $state(false);
  let errorMsg = $state<string | null>(null);
  let selectedPathId = $state<string | null>(null);
  let storageMode = $state<'sqlite' | 'memory'>('sqlite');

  onMount(async () => {
    themeStore.init();
    await Promise.all([loadInitialData(), refreshSnapshots()]);
  });

  async function loadInitialData() {
    loadingAnalysis = true;
    errorMsg = null;
    try {
      const [health, topoList] = await Promise.all([
        apiClient.getHealth(),
        apiClient.listTopologies(),
      ]);
      storageMode = health.storageMode;
      topologies = topoList.items;
      await runAnalysis(selectedTopologyId, appliedPatchIds);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to reach MeshGuard API.';
    } finally {
      loadingAnalysis = false;
    }
  }

  async function runAnalysis(topologyId: string, patches: string[]) {
    loadingAnalysis = true;
    errorMsg = null;
    try {
      analysis = await apiClient.analyzeTopology({
        topologyId,
        appliedPatchIds: patches,
        customPolicyRaw: customPolicyPayload?.rawPolicy,
        customPrincipalName: customPolicyPayload?.principalName,
        customTargetCrownJewelId: customPolicyPayload?.targetCrownJewelId,
      });
      selectedPathId = null;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Analysis failed.';
      toastStore.push('Simulation error', 'error', errorMsg);
    } finally {
      loadingAnalysis = false;
    }
  }

  async function refreshSnapshots() {
    loadingSnapshots = true;
    try {
      const res = await apiClient.listSnapshots();
      snapshots = res.items;
    } catch {
      // Non-fatal on initial load
    } finally {
      loadingSnapshots = false;
    }
  }

  async function selectTopology(id: string) {
    selectedTopologyId = id;
    appliedPatchIds = [];
    customPolicyPayload = null;
    await runAnalysis(id, []);
    toastStore.push('Topology loaded', 'info', topologies.find((t) => t.id === id)?.name);
  }

  async function togglePatch(patchId: string) {
    const exists = appliedPatchIds.includes(patchId);
    const next = exists
      ? appliedPatchIds.filter((id) => id !== patchId)
      : [...appliedPatchIds, patchId];
    appliedPatchIds = next;
    await runAnalysis(selectedTopologyId, next);
    toastStore.push(
      exists ? 'Patch reverted' : 'Least-privilege patch simulated',
      exists ? 'info' : 'success',
    );
  }

  async function applyAllPatches() {
    if (!analysis) return;
    const allIds = analysis.patches.map((p) => p.id);
    appliedPatchIds = allIds;
    await runAnalysis(selectedTopologyId, allIds);
    toastStore.push('All chokepoint patches simulated', 'success');
  }

  async function resetPatches() {
    appliedPatchIds = [];
    await runAnalysis(selectedTopologyId, []);
    toastStore.push('Simulation reset to unpatched baseline', 'info');
  }

  async function handleInjectCustomPolicy(
    rawPolicy: string,
    principalName: string,
    targetCrownJewelId: string,
  ) {
    customPolicyPayload = { rawPolicy, principalName, targetCrownJewelId };
    activeTab = 'workbench';
    await runAnalysis(selectedTopologyId, appliedPatchIds);
    toastStore.push(
      'Custom policy injected into Blast-Radius Graph',
      'warning',
      `Evaluated ${principalName} against active crown jewels.`,
    );
  }

  async function handleSaveSnapshot(name: string) {
    try {
      const saved = await apiClient.createSnapshot({
        name,
        topologyId: selectedTopologyId,
        appliedPatchIds,
      });
      snapshots = [saved, ...snapshots];
      toastStore.push('Audit snapshot persisted', 'success', saved.name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save snapshot.';
      toastStore.push('Snapshot error', 'error', msg);
    }
  }

  async function handleRestoreSnapshot(snap: SnapshotRecord) {
    selectedTopologyId = snap.topologyId;
    appliedPatchIds = [...snap.appliedPatchIds];
    customPolicyPayload = null;
    activeTab = 'workbench';
    await runAnalysis(snap.topologyId, snap.appliedPatchIds);
    toastStore.push('Snapshot restored', 'info', snap.name);
  }

  async function handleDeleteSnapshot(id: string) {
    try {
      await apiClient.deleteSnapshot(id);
      snapshots = snapshots.filter((s) => s.id !== id);
      toastStore.push('Snapshot deleted', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed.';
      toastStore.push('Error', 'error', msg);
    }
  }

  async function handleDownloadSarif() {
    try {
      const sarif = await apiClient.exportSarif({
        topologyId: selectedTopologyId,
        appliedPatchIds,
        customPolicyRaw: customPolicyPayload?.rawPolicy,
        customPrincipalName: customPolicyPayload?.principalName,
        customTargetCrownJewelId: customPolicyPayload?.targetCrownJewelId,
      });
      const blob = new Blob([JSON.stringify(sarif, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meshguard-${selectedTopologyId}.sarif.json`;
      a.click();
      URL.revokeObjectURL(url);
      toastStore.push('SARIF v2.1.0 report exported', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SARIF export failed.';
      toastStore.push('Export error', 'error', msg);
    }
  }

  const commandActions = $derived<CommandAction[]>([
    {
      id: 'nav-overview',
      label: 'Go to Overview & Landing',
      category: 'Navigation',
      run: () => (activeTab = 'overview'),
    },
    {
      id: 'nav-workbench',
      label: 'Open Blast-Radius Graph Workbench',
      category: 'Navigation',
      run: () => (activeTab = 'workbench'),
    },
    {
      id: 'nav-compiler',
      label: 'Open IAM / RBAC Policy Compiler',
      category: 'Policy',
      run: () => (activeTab = 'compiler'),
    },
    {
      id: 'nav-ledger',
      label: 'Open Compliance & Audit Ledger',
      category: 'Ledger',
      run: () => (activeTab = 'ledger'),
    },
    ...topologies.map((t) => ({
      id: `topo-${t.id}`,
      label: `Load Topology: ${t.name}`,
      category: 'Navigation',
      run: () => {
        activeTab = 'workbench';
        void selectTopology(t.id);
      },
    })),
    {
      id: 'patch-all',
      label: 'Apply All Chokepoint Patches',
      category: 'Remediation',
      run: () => void applyAllPatches(),
    },
    {
      id: 'patch-reset',
      label: 'Reset All Simulated Patches',
      category: 'Remediation',
      run: () => void resetPatches(),
    },
    {
      id: 'export-sarif',
      label: 'Export SARIF v2.1.0 CI/CD Report',
      category: 'Export',
      run: () => void handleDownloadSarif(),
    },
    {
      id: 'toggle-theme',
      label: `Switch to ${themeStore.mode === 'dark' ? 'Light' : 'Dark'} Theme`,
      category: 'Appearance',
      run: () => themeStore.toggle(),
    },
  ]);

  const crownJewelNodes = $derived(
    analysis?.nodes.filter((n) => n.isCrownJewel) ?? [],
  );
</script>

<div class="flex min-h-screen flex-col">
  <Navbar
    bind:activeTab
    onOpenPalette={() => (paletteOpen = true)}
    blastRadiusScore={analysis?.summary.blastRadiusScore ?? 0}
  />

  <main class="flex-1">
    {#if activeTab === 'overview'}
      <HeroLanding
        onLaunchWorkbench={(presetId) => {
          activeTab = 'workbench';
          if (presetId && presetId !== selectedTopologyId) {
            void selectTopology(presetId);
          }
        }}
        onOpenCompiler={() => (activeTab = 'compiler')}
      />
    {/if}

    {#if activeTab !== 'overview'}
      <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <!-- Workbench Header & Topology Switcher -->
        <div class="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/90">
          <div class="flex flex-wrap items-center gap-3">
            <label class="text-xs">
              <span class="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Identity Topology
              </span>
              <select
                value={selectedTopologyId}
                onchange={(e) => selectTopology((e.currentTarget as HTMLSelectElement).value)}
                class="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {#each topologies as topo (topo.id)}
                  <option value={topo.id}>{topo.name}</option>
                {/each}
              </select>
            </label>

            {#if customPolicyPayload}
              <div class="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
                <span>Custom policy injected: <strong>{customPolicyPayload.principalName}</strong></span>
                <button
                  type="button"
                  onclick={() => {
                    customPolicyPayload = null;
                    void runAnalysis(selectedTopologyId, appliedPatchIds);
                  }}
                  class="underline hover:no-underline"
                >
                  Clear
                </button>
              </div>
            {/if}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onclick={() => (personaView = 'engineer')}
                class={`rounded-lg px-2.5 py-1 font-medium transition ${
                  personaView === 'engineer'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Security Engineer
              </button>
              <button
                type="button"
                onclick={() => (personaView = 'executive')}
                class={`rounded-lg px-2.5 py-1 font-medium transition ${
                  personaView === 'executive'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                CISO Posture
              </button>
            </div>

            <button
              type="button"
              onclick={handleDownloadSarif}
              class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download class="h-3.5 w-3.5 text-indigo-500" />
              <span>SARIF</span>
            </button>
          </div>
        </div>

        {#if errorMsg}
          <div class="mb-6 flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
            <div class="flex items-center gap-2.5">
              <AlertTriangle class="h-5 w-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onclick={loadInitialData}
              class="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <RefreshCw class="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        {/if}

        {#if loadingAnalysis && !analysis}
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {#each [1, 2, 3, 4] as idx (idx)}
              <div class="skeleton-shimmer h-28 rounded-2xl"></div>
            {/each}
          </div>
          <div class="skeleton-shimmer mt-6 h-96 rounded-2xl"></div>
        {:else if analysis}
          <!-- KPI Metric Cards -->
          <div class="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <motion.div
              whileHover={{ y: -2 }}
              class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Blast Radius Score</span>
                <AlertTriangle
                  class={`h-4 w-4 ${
                    analysis.summary.blastRadiusScore >= 60 ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                />
              </div>
              <div class="mt-2 flex items-baseline gap-2">
                <span class="font-display text-3xl font-bold text-slate-900 dark:text-white">
                  {analysis.summary.blastRadiusScore}
                </span>
                <span class="font-mono text-xs text-slate-400">/ 100</span>
              </div>
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {analysis.summary.severedEdges} of {analysis.summary.totalEdges} risky edges mitigated
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Active Attack Paths</span>
                <Route class="h-4 w-4 text-indigo-500" />
              </div>
              <div class="mt-2 flex items-baseline gap-2">
                <span class="font-display text-3xl font-bold text-slate-900 dark:text-white">
                  {analysis.summary.totalAttackPaths}
                </span>
                <span class="font-mono text-xs text-rose-500">
                  {analysis.summary.criticalPathCount} critical
                </span>
              </div>
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Entry points to crown jewels
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Exposed Crown Jewels</span>
                <Database class="h-4 w-4 text-amber-500" />
              </div>
              <div class="mt-2 flex items-baseline gap-2">
                <span class="font-display text-3xl font-bold text-slate-900 dark:text-white">
                  {analysis.summary.reachableCrownJewels}
                </span>
                <span class="font-mono text-xs text-slate-400">
                  / {analysis.summary.totalCrownJewels} total
                </span>
              </div>
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Tier-0 databases, KMS &amp; Vault keys
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Est. Time to Compromise</span>
                <Clock class="h-4 w-4 text-cyan-500" />
              </div>
              <div class="mt-2 flex items-baseline gap-2">
                <span class="font-display text-3xl font-bold text-slate-900 dark:text-white">
                  {analysis.summary.meanTimeToCompromiseMinutes === 0
                    ? '∞'
                    : `${analysis.summary.meanTimeToCompromiseMinutes}m`}
                </span>
                <span class="font-mono text-xs text-slate-400">
                  {analysis.summary.meanTimeToCompromiseMinutes === 0 ? 'blocked' : 'MTTC'}
                </span>
              </div>
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Weighted by IAM condition friction
              </p>
            </motion.div>
          </div>

          {#if activeTab === 'workbench'}
            <div class="space-y-6">
              {#if personaView === 'executive'}
                <div class="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-5">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        CISO Executive Summary
                      </span>
                      <h2 class="font-display mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                        {analysis.topologyName} — Risk &amp; Remediation Brief
                      </h2>
                    </div>
                    <div class="flex gap-2">
                      <button
                        type="button"
                        onclick={applyAllPatches}
                        class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        <Sparkles class="h-3.5 w-3.5" /> Simulate Full Remediation
                      </button>
                      {#if appliedPatchIds.length > 0}
                        <button
                          type="button"
                          onclick={resetPatches}
                          class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <RotateCcw class="h-3.5 w-3.5" /> Reset
                        </button>
                      {/if}
                    </div>
                  </div>
                  <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {#if analysis.summary.totalAttackPaths === 0}
                      All Tier-0 crown jewels are cryptographically isolated from perimeter entry
                      surfaces. SOC2 CC6.1 and NIST AC-6 controls are passing.
                    {:else}
                      Currently <strong>{analysis.summary.totalAttackPaths}</strong> lateral-movement
                      path(s) expose <strong>{analysis.summary.reachableCrownJewels}</strong> crown
                      jewel asset(s) with a blast radius score of
                      <strong>{analysis.summary.blastRadiusScore}/100</strong>. Resolving the top
                      chokepoint ({analysis.chokepoints[0]?.mechanism}) severs
                      <strong>{analysis.chokepoints[0]?.coveragePercent ?? 0}%</strong> of attack
                      routes.
                    {/if}
                  </p>
                </div>
              {/if}

              <BlastRadiusGraph
                {analysis}
                {appliedPatchIds}
                onTogglePatch={togglePatch}
                {selectedPathId}
              />

              <!-- Active Attack Paths Strip -->
              <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
                <div class="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Discovered Attack Paths ({analysis.attackPaths.length})
                    </h3>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      Click a path to isolate its exact edges on the Blast-Radius Graph above.
                    </p>
                  </div>
                  {#if selectedPathId}
                    <button
                      type="button"
                      onclick={() => (selectedPathId = null)}
                      class="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Show All Paths
                    </button>
                  {/if}
                </div>

                {#if analysis.attackPaths.length === 0}
                  <div class="flex items-center gap-3 py-6 text-sm text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck class="h-5 w-5 shrink-0" />
                    <span>Zero multi-hop attack paths remain from entry points to crown jewels.</span>
                  </div>
                {:else}
                  <div class="mt-3 grid gap-2.5 md:grid-cols-2">
                    {#each analysis.attackPaths as path (path.id)}
                      <button
                        type="button"
                        onclick={() => (selectedPathId = selectedPathId === path.id ? null : path.id)}
                        class={`rounded-xl border p-3 text-left transition ${
                          selectedPathId === path.id
                            ? 'border-rose-500 bg-rose-500/10'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div class="flex items-center justify-between gap-2">
                          <span
                            class={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              path.severity === 'CRITICAL'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {path.severity} · Exploitability {path.exploitabilityScore}/100
                          </span>
                          <span class="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {path.hopCount} hops
                          </span>
                        </div>
                        <p class="mt-1.5 font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                          {path.narrative}
                        </p>
                      </button>
                    {/each}
                  </div>
                {/if}
              </div>

              {#if personaView === 'engineer'}
                <PatchDiffWorkbench
                  {analysis}
                  {appliedPatchIds}
                  onTogglePatch={togglePatch}
                  onApplyAllPatches={applyAllPatches}
                  onResetPatches={resetPatches}
                />
              {/if}
            </div>
          {:else if activeTab === 'compiler'}
            <PolicyCompilerView
              crownJewels={crownJewelNodes}
              onInjectIntoGraph={handleInjectCustomPolicy}
            />
          {:else if activeTab === 'ledger'}
            <AuditLedgerView
              {analysis}
              {snapshots}
              {loadingSnapshots}
              onSaveSnapshot={handleSaveSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onDownloadSarif={handleDownloadSarif}
            />
          {/if}
        {/if}
      </div>
    {/if}
  </main>

  <footer class="border-t border-slate-200/80 bg-white/70 py-6 text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-950/70 dark:text-slate-400">
    <div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
      <p>
        <strong class="font-display text-slate-800 dark:text-slate-200">MeshGuard</strong> ·
        Zero-Trust IAM Blast-Radius Graph &amp; Least-Privilege Policy Compiler
      </p>
      <p class="font-mono text-[11px]">
        Backend: NestJS + SQLite ({storageMode}) · Frontend: Svelte 5 + Tailwind v4
      </p>
    </div>
  </footer>

  <CommandPalette bind:open={paletteOpen} actions={commandActions} />
  <ToastStack />
</div>
