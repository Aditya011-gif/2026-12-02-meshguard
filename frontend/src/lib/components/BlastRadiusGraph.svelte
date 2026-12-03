<script lang="ts">
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import { motion, AnimatePresence } from '@humanspeak/svelte-motion';
  import {
    Flame,
    X,
    KeyRound,
    Database,
    Globe,
  } from 'lucide-svelte';
  import type { GraphEdge, GraphNode, TopologyAnalysis } from '../types';

  let {
    analysis,
    appliedPatchIds = [],
    onTogglePatch,
    selectedPathId = null,
  }: {
    analysis: TopologyAnalysis;
    appliedPatchIds: string[];
    onTogglePatch: (patchId: string) => void;
    selectedPathId?: string | null;
  } = $props();

  let showHeatmap = $state(true);
  let kindFilter = $state<'all' | GraphNode['kind']>('all');
  let selectedNodeId = $state<string | null>(null);
  let selectedEdgeId = $state<string | null>(null);

  const SVG_WIDTH = 940;
  const SVG_HEIGHT = 430;

  interface PositionedNode extends GraphNode {
    x: number;
    y: number;
  }

  const severedSet = $derived(new Set(analysis.severedEdgeIds));
  const hardenedSet = $derived(new Set(analysis.hardenedEdgeIds));
  const patchSet = $derived(new Set(appliedPatchIds));

  const activePathEdgeSet = $derived.by(() => {
    if (selectedPathId) {
      const path = analysis.attackPaths.find((p) => p.id === selectedPathId);
      return new SvelteSet(path?.edgeIds ?? []);
    }
    const set = new SvelteSet<string>();
    for (const p of analysis.attackPaths) {
      for (const eId of p.edgeIds) set.add(eId);
    }
    return set;
  });

  const positionedNodes = $derived.by<PositionedNode[]>(() => {
    const filtered =
      kindFilter === 'all'
        ? analysis.nodes
        : analysis.nodes.filter((n) => n.kind === kindFilter);

    const tiers = new SvelteMap<number, GraphNode[]>();
    for (const node of filtered) {
      const list = tiers.get(node.tier) ?? [];
      list.push(node);
      tiers.set(node.tier, list);
    }

    const tierXs: Record<number, number> = {
      0: 120,
      1: 360,
      2: 600,
      3: 820,
    };

    const result: PositionedNode[] = [];
    for (const [tier, nodesInTier] of tiers.entries()) {
      const x = tierXs[tier] ?? 120 + tier * 230;
      const count = nodesInTier.length;
      const verticalPadding = 74;
      const usableHeight = SVG_HEIGHT - verticalPadding * 2;

      nodesInTier.forEach((node, idx) => {
        const y =
          count === 1
            ? SVG_HEIGHT / 2
            : verticalPadding + (usableHeight / (count - 1)) * idx;
        result.push({ ...node, x, y });
      });
    }
    return result;
  });

  const nodePosMap = $derived(new Map(positionedNodes.map((n) => [n.id, n])));

  const visibleEdges = $derived(
    analysis.edges.filter((e) => nodePosMap.has(e.source) && nodePosMap.has(e.target)),
  );

  const selectedNode = $derived(
    selectedNodeId ? analysis.nodes.find((n) => n.id === selectedNodeId) ?? null : null,
  );
  const selectedEdge = $derived(
    selectedEdgeId ? analysis.edges.find((e) => e.id === selectedEdgeId) ?? null : null,
  );

  function edgeCurvePath(src: PositionedNode, dst: PositionedNode): string {
    const dx = Math.abs(dst.x - src.x) * 0.48;
    return `M ${src.x} ${src.y} C ${src.x + dx} ${src.y}, ${dst.x - dx} ${dst.y}, ${dst.x} ${dst.y}`;
  }

  function edgeMidpoint(src: PositionedNode, dst: PositionedNode): { x: number; y: number } {
    return { x: (src.x + dst.x) / 2, y: (src.y + dst.y) / 2 };
  }

  function selectNode(node: GraphNode) {
    selectedEdgeId = null;
    selectedNodeId = selectedNodeId === node.id ? null : node.id;
  }

  function selectEdge(edge: GraphEdge) {
    selectedNodeId = null;
    selectedEdgeId = selectedEdgeId === edge.id ? null : edge.id;
  }

  function nodeColorClass(node: GraphNode): string {
    if (node.isCrownJewel) {
      const reachable = analysis.attackPaths.some((p) => p.crownJewelId === node.id);
      return reachable
        ? 'stroke-rose-500 fill-rose-50 dark:fill-rose-950/70'
        : 'stroke-emerald-500 fill-emerald-50 dark:fill-emerald-950/60';
    }
    if (node.isEntryPoint) {
      return 'stroke-amber-500 fill-amber-50 dark:fill-amber-950/60';
    }
    if (showHeatmap && node.privilegeLevel >= 8) {
      return 'stroke-rose-400 fill-rose-50/70 dark:fill-rose-950/40';
    }
    return 'stroke-indigo-500 fill-white dark:fill-slate-900';
  }
</script>

<div class="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
  <!-- Toolbar -->
  <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
    <div class="flex flex-wrap items-center gap-1.5">
      {#each [
        { id: 'all', label: 'All Tiers' },
        { id: 'entry_point', label: 'Entry Points' },
        { id: 'iam_role', label: 'IAM Roles' },
        { id: 'k8s_rbac', label: 'K8s RBAC' },
        { id: 'crown_jewel', label: 'Crown Jewels' },
      ] as tab (tab.id)}
        <button
          type="button"
          onclick={() => (kindFilter = tab.id as 'all' | GraphNode['kind'])}
          class={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            kindFilter === tab.id
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={() => (showHeatmap = !showHeatmap)}
        class={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
          showHeatmap
            ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
            : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
        }`}
      >
        <Flame class="h-3.5 w-3.5" />
        <span>Risk Heatmap</span>
      </button>
    </div>
  </div>

  <!-- Tier Headers & SVG Canvas -->
  <div class="relative overflow-x-auto bg-blueprint">
    <div class="min-w-[780px]">
      <div class="grid grid-cols-4 border-b border-slate-200/70 bg-slate-50/70 px-6 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800/70 dark:bg-slate-950/60 dark:text-slate-400">
        <span>Tier 0 · Entry Surface</span>
        <span class="text-center">Tier 1 · Federation / Compute</span>
        <span class="text-center">Tier 2 · Privilege Roles</span>
        <span class="text-right">Tier 3 · Crown Jewels</span>
      </div>

      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        class="h-[390px] w-full select-none"
        role="img"
        aria-label="Interactive IAM Blast-Radius Attack Graph"
      >
        <defs>
          <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
          </marker>
          <marker id="arrow-safe" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
          </marker>
        </defs>

        <!-- Edges -->
        {#each visibleEdges as edge (edge.id)}
          {@const src = nodePosMap.get(edge.source)}
          {@const dst = nodePosMap.get(edge.target)}
          {#if src && dst}
            {@const isSevered = severedSet.has(edge.id)}
            {@const isHardened = hardenedSet.has(edge.id)}
            {@const isInAttackPath = !isSevered && activePathEdgeSet.has(edge.id)}
            {@const mid = edgeMidpoint(src, dst)}
            {@const d = edgeCurvePath(src, dst)}
            <g
              class="cursor-pointer"
              onclick={() => selectEdge(edge)}
              onkeydown={(e) => e.key === 'Enter' && selectEdge(edge)}
              role="button"
              tabindex="0"
              aria-label={`Edge ${edge.mechanism} from ${src.label} to ${dst.label}`}
            >
              <!-- Invisible wider hit target -->
              <path {d} fill="none" stroke="transparent" stroke-width="16" />

              {#if isSevered}
                <path
                  {d}
                  fill="none"
                  stroke="#10b981"
                  stroke-width="2"
                  stroke-dasharray="5 5"
                  opacity="0.55"
                  marker-end="url(#arrow-safe)"
                />
              {:else if isInAttackPath}
                <path
                  {d}
                  fill="none"
                  stroke="#f43f5e"
                  stroke-width={selectedEdgeId === edge.id ? 4 : 2.6}
                  opacity="0.28"
                />
                <path
                  {d}
                  fill="none"
                  stroke="#f43f5e"
                  stroke-width={selectedEdgeId === edge.id ? 3.2 : 2.2}
                  class="animate-attack-beam"
                  marker-end="url(#arrow-active)"
                />
              {:else}
                <path
                  {d}
                  fill="none"
                  stroke={isHardened ? '#10b981' : '#64748b'}
                  stroke-width={selectedEdgeId === edge.id ? 3 : 1.8}
                  opacity="0.7"
                  marker-end={isHardened ? 'url(#arrow-safe)' : 'url(#arrow-muted)'}
                />
              {/if}

              <!-- Edge Mechanism Pill -->
              <g transform={`translate(${mid.x}, ${mid.y})`}>
                <rect
                  x="-58"
                  y="-11"
                  width="116"
                  height="22"
                  rx="6"
                  class={`transition ${
                    selectedEdgeId === edge.id
                      ? 'fill-indigo-600 stroke-indigo-300'
                      : isSevered
                        ? 'fill-emerald-950/90 stroke-emerald-500/60'
                        : isInAttackPath
                          ? 'fill-rose-950/90 stroke-rose-500/70'
                          : 'fill-slate-900/90 stroke-slate-700'
                  }`}
                  stroke-width="1"
                />
                <text
                  text-anchor="middle"
                  dy="3.5"
                  class="fill-white font-mono text-[9.5px] font-medium"
                >
                  {isSevered ? 'SEVERED' : edge.mechanism.slice(0, 18)}
                </text>
              </g>
            </g>
          {/if}
        {/each}

        <!-- Nodes -->
        {#each positionedNodes as node (node.id)}
          {@const isSelected = selectedNodeId === node.id}
          {@const isReachableCrown =
            node.isCrownJewel && analysis.attackPaths.some((p) => p.crownJewelId === node.id)}
          <g
            transform={`translate(${node.x}, ${node.y})`}
            class="cursor-pointer"
            onclick={() => selectNode(node)}
            onkeydown={(e) => e.key === 'Enter' && selectNode(node)}
            role="button"
            tabindex="0"
            aria-label={`Inspect node ${node.label}`}
          >
            {#if showHeatmap && (isReachableCrown || node.isEntryPoint || node.privilegeLevel >= 8)}
              <rect
                x="-82"
                y="-34"
                width="164"
                height="68"
                rx="16"
                fill="none"
                stroke={isReachableCrown || node.privilegeLevel >= 8 ? '#f43f5e' : '#f59e0b'}
                stroke-width="1.5"
                opacity="0.32"
              />
            {/if}

            <rect
              x="-76"
              y="-28"
              width="152"
              height="56"
              rx="12"
              stroke-width={isSelected ? 2.6 : 1.75}
              class={`${nodeColorClass(node)} transition`}
            />

            <text
              x="0"
              y="-6"
              text-anchor="middle"
              class="fill-slate-900 font-display text-[11.5px] font-bold dark:fill-white"
            >
              {node.label.length > 21 ? `${node.label.slice(0, 19)}…` : node.label}
            </text>
            <text
              x="0"
              y="12"
              text-anchor="middle"
              class="fill-slate-500 font-mono text-[9.5px] dark:fill-slate-400"
            >
              {node.accountOrNamespace}
            </text>
          </g>
        {/each}
      </svg>
    </div>

    <!-- Contextual Side-Sheet Inspector Drawer -->
    <AnimatePresence>
      {#if selectedNode || selectedEdge}
        <motion.aside
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.2 }}
          class="absolute top-3 right-3 bottom-3 z-20 w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white/95 p-4 shadow-2xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900/95"
        >
          <div class="flex items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {selectedNode ? `Principal · ${selectedNode.kind}` : 'Trust Edge Inspector'}
              </span>
              <h3 class="font-display mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {selectedNode ? selectedNode.label : selectedEdge?.mechanism}
              </h3>
            </div>
            <button
              type="button"
              onclick={() => {
                selectedNodeId = null;
                selectedEdgeId = null;
              }}
              aria-label="Close inspector"
              class="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          {#if selectedNode}
            <div class="mt-3 space-y-3 text-xs">
              <div>
                <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">ARN / Reference</p>
                <p class="mt-0.5 break-all rounded-lg bg-slate-100 p-2 font-mono text-[11px] text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {selectedNode.arnOrRef}
                </p>
              </div>
              <p class="leading-relaxed text-slate-600 dark:text-slate-300">
                {selectedNode.metadata.description}
              </p>
              <div class="grid grid-cols-2 gap-2">
                <div class="rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                  <span class="text-[10px] text-slate-500">Owner</span>
                  <p class="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {selectedNode.metadata.owner}
                  </p>
                </div>
                <div class="rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                  <span class="text-[10px] text-slate-500">Privilege</span>
                  <p class="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {selectedNode.privilegeLevel}/10
                  </p>
                </div>
              </div>
            </div>
          {:else if selectedEdge}
            {@const isSevered = severedSet.has(selectedEdge.id)}
            <div class="mt-3 space-y-3 text-xs">
              <div class="flex items-center justify-between">
                <span class="text-slate-500 dark:text-slate-400">Severity</span>
                <span
                  class={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    isSevered
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      : selectedEdge.severity === 'CRITICAL'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {isSevered ? 'MITIGATED' : selectedEdge.severity}
                </span>
              </div>

              <div>
                <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Action &amp; Scope</p>
                <p class="mt-0.5 rounded-lg bg-slate-100 p-2 font-mono text-[11px] text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {selectedEdge.actionSummary}
                  <br />
                  Resource: {selectedEdge.resourceScope}
                </p>
              </div>

              <p class="leading-relaxed text-slate-600 dark:text-slate-300">{selectedEdge.rationale}</p>

              <div class="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <div class={`rounded-md px-2 py-1 ${selectedEdge.conditions.mfaRequired ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-600 dark:text-rose-300'}`}>
                  MFA: {selectedEdge.conditions.mfaRequired ? 'Required' : 'Missing'}
                </div>
                <div class={`rounded-md px-2 py-1 ${selectedEdge.conditions.resourceScoped ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-600 dark:text-rose-300'}`}>
                  ARN Scoped: {selectedEdge.conditions.resourceScoped ? 'Yes' : 'Wildcard'}
                </div>
              </div>

              {#if selectedEdge.patchId}
                {@const isApplied = patchSet.has(selectedEdge.patchId)}
                <button
                  type="button"
                  onclick={() => selectedEdge?.patchId && onTogglePatch(selectedEdge.patchId)}
                  class={`w-full rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    isApplied
                      ? 'bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200'
                      : 'bg-indigo-600 text-white hover:bg-indigo-500'
                  }`}
                >
                  {isApplied ? 'Revert Patch on This Edge' : 'Apply Least-Privilege Patch'}
                </button>
              {/if}
            </div>
          {/if}
        </motion.aside>
      {/if}
    </AnimatePresence>
  </div>

  <!-- Legend Footer -->
  <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
    <div class="flex flex-wrap items-center gap-4">
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2 w-4 rounded-full bg-rose-500"></span> Active Attack Vector
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-0.5 w-4 border-t-2 border-dashed border-emerald-500"></span> Severed / Guarded Edge
      </span>
      <span class="inline-flex items-center gap-1.5">
        <Database class="h-3.5 w-3.5 text-rose-500" /> Crown Jewel
      </span>
      <span class="inline-flex items-center gap-1.5">
        <Globe class="h-3.5 w-3.5 text-amber-500" /> Entry Point
      </span>
      <span class="inline-flex items-center gap-1.5">
        <KeyRound class="h-3.5 w-3.5 text-indigo-500" /> IAM / RBAC
      </span>
    </div>
    <span class="font-mono text-[11px]">Click any node or edge to inspect</span>
  </div>
</div>
