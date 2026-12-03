<script lang="ts">
  import { motion } from '@humanspeak/svelte-motion';
  import {
    ArrowRight,
    ShieldCheck,
    GitBranch,
    Zap,
    FileCode2,
    Lock,
    Layers,
    Terminal,
    CheckCircle2,
    AlertOctagon,
  } from 'lucide-svelte';

  let {
    onLaunchWorkbench,
    onOpenCompiler,
  }: {
    onLaunchWorkbench: (presetId?: string) => void;
    onOpenCompiler: () => void;
  } = $props();

  let heroPatched = $state(false);

  const bentoCards = [
    {
      title: 'Bounded Lateral-Movement Solver',
      description:
        'Traverses sts:AssumeRole, iam:PassRole, IRSA, and K8s RBAC edges to compute exact multi-hop routes from perimeter entry points to crown jewels.',
      icon: GitBranch,
      tag: 'Graph Engine',
      accent: 'from-indigo-500/15 to-cyan-500/10 border-indigo-500/20',
    },
    {
      title: 'Chokepoint Centrality Ranking',
      description:
        'Ranks single IAM edges by attack-path coverage percentage so engineers sever 80%+ of blast radius with one surgical policy edit.',
      icon: Zap,
      tag: 'Min-Cut Prioritization',
      accent: 'from-amber-500/15 to-rose-500/10 border-amber-500/20',
    },
    {
      title: 'Least-Privilege Diff Compiler',
      description:
        'Parses raw AWS IAM JSON or Kubernetes RBAC YAML, flags wildcard grants, and emits production-ready IAM JSON and Terraform HCL patches.',
      icon: FileCode2,
      tag: 'Policy-as-Code',
      accent: 'from-emerald-500/15 to-teal-500/10 border-emerald-500/20',
    },
    {
      title: 'SARIF v2.1.0 & SOC2 Posture',
      description:
        'Maps active attack paths against SOC2 CC6.1, NIST 800-53 AC-6, and CIS AWS 1.16, with GitHub Code Scanning SARIF & SQLite audit trails.',
      icon: ShieldCheck,
      tag: 'CI/CD Governance',
      accent: 'from-violet-500/15 to-indigo-500/10 border-violet-500/20',
    },
  ];
</script>

<section class="relative overflow-hidden border-b border-slate-200/80 bg-blueprint py-14 sm:py-20 dark:border-slate-800/80">
  <div
    class="pointer-events-none absolute -top-24 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/15 via-cyan-400/10 to-transparent blur-3xl"
  ></div>

  <div class="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div class="grid items-center gap-10 lg:grid-cols-12">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        class="lg:col-span-7"
      >
        <div
          class="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/90 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm backdrop-blur dark:border-indigo-500/30 dark:bg-slate-900/90 dark:text-indigo-300"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-cyan-500"></span>
          <span>Zero-Trust IAM Blast-Radius Engine · Multi-Cloud Graph</span>
        </div>

        <h1
          class="font-display mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08] dark:text-white"
        >
          See the exact IAM path to your
          <span class="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-cyan-300 dark:to-emerald-300">
            crown jewels
          </span>
          —before attackers traverse it.
        </h1>

        <p class="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
          Flat IAM scanners drown teams in isolated warnings. MeshGuard builds the live identity
          trust graph across AWS IAM, GitHub OIDC, and Kubernetes RBAC, pinpoints the single
          chokepoint edge driving your blast radius, and compiles least-privilege Terraform &amp; JSON
          diffs you can simulate in real time.
        </p>

        <div class="mt-8 flex flex-wrap items-center gap-3.5">
          <button
            type="button"
            onclick={() => onLaunchWorkbench('fintech-aws-eks')}
            class="group inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:-translate-y-0.5 hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950"
          >
            <span>Launch Attack-Path Workbench</span>
            <ArrowRight class="h-4 w-4 transition group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onclick={onOpenCompiler}
            class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm backdrop-blur transition hover:border-indigo-400 hover:bg-white dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:border-indigo-500"
          >
            <Terminal class="h-4 w-4 text-indigo-500" />
            <span>Compile IAM / RBAC Policy</span>
          </button>
        </div>

        <div class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span class="inline-flex items-center gap-1.5">
            <Lock class="h-3.5 w-3.5 text-emerald-500" /> Deterministic BFS/DFS Solver
          </span>
          <span class="inline-flex items-center gap-1.5">
            <Layers class="h-3.5 w-3.5 text-indigo-500" /> AWS IAM + K8s RBAC + OIDC
          </span>
          <span class="inline-flex items-center gap-1.5">
            <ShieldCheck class="h-3.5 w-3.5 text-cyan-500" /> SARIF v2.1.0 CI/CD Export
          </span>
        </div>
      </motion.div>

      <!-- Interactive Hero Attack-Chain Simulator Card -->
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.1 }}
        class="lg:col-span-5"
      >
        <div
          class="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-2xl shadow-slate-900/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-black/40"
        >
          <div class="flex items-center justify-between border-b border-slate-200 pb-3.5 dark:border-slate-800">
            <div>
              <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Live Attack-Chain Preview
              </p>
              <h2 class="font-display text-base font-bold text-slate-900 dark:text-white">
                FinTech PCI Lateral Pivot
              </h2>
            </div>
            <button
              type="button"
              onclick={() => (heroPatched = !heroPatched)}
              class={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                heroPatched
                  ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/30 hover:bg-rose-500/25 dark:text-rose-300'
              }`}
            >
              {heroPatched ? 'Patch Applied (Reset)' : 'Simulate Chokepoint Patch'}
            </button>
          </div>

          <div class="mt-4 space-y-2.5">
            <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/70">
              <div>
                <span class="font-mono text-[10px] uppercase text-slate-400">Entry · Tier 0</span>
                <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">GitHub OIDC Runner</p>
              </div>
              <span class="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                repo:acme-pay/*
              </span>
            </div>

            <div class="flex items-center justify-center gap-2 font-mono text-[11px]">
              <span class={`h-4 w-0.5 ${heroPatched ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
              <span
                class={`rounded-full px-2.5 py-0.5 font-medium ${
                  heroPatched
                    ? 'bg-emerald-500/15 text-emerald-600 line-through dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                }`}
              >
                {heroPatched ? 'SEVERED · Branch Pinned' : 'iam:PassRole on Resource: *'}
              </span>
            </div>

            <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/70">
              <div>
                <span class="font-mono text-[10px] uppercase text-slate-400">Pivot · Tier 2</span>
                <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">AWS::LedgerBreakglass</p>
              </div>
              <span class="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                No MFA Guard
              </span>
            </div>

            <div class="flex items-center justify-center gap-2 font-mono text-[11px]">
              <span class={`h-4 w-0.5 ${heroPatched ? 'bg-slate-400/40' : 'bg-rose-500'}`}></span>
              <span class="text-slate-500 dark:text-slate-400">
                {heroPatched ? 'Unreachable from perimeter' : 'kms:Decrypt + rds-db:connect'}
              </span>
            </div>

            <div
              class={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition ${
                heroPatched
                  ? 'border-emerald-500/30 bg-emerald-500/10'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div>
                <span class="font-mono text-[10px] uppercase text-slate-500 dark:text-slate-400">
                  Crown Jewel · Tier 3
                </span>
                <p class="text-sm font-bold text-slate-900 dark:text-white">
                  Prod Payment Ledger RDS
                </p>
              </div>
              {#if heroPatched}
                <span class="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 class="h-4 w-4" /> SAFE (0/100)
                </span>
              {:else}
                <span class="inline-flex items-center gap-1 font-mono text-xs font-semibold text-rose-600 dark:text-rose-300">
                  <AlertOctagon class="h-4 w-4" /> COMPROMISED
                </span>
              {/if}
            </div>
          </div>

          <div class="mt-4 flex items-center justify-between rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs dark:bg-slate-950/90">
            <span class="text-slate-600 dark:text-slate-400">Simulated Blast Radius</span>
            <span
              class={`font-mono text-sm font-bold ${
                heroPatched ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {heroPatched ? '6 / 100 · Mitigated' : '89 / 100 · Critical'}
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  </div>
</section>

<!-- Architectural Bento Grid -->
<section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
  <div class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div>
      <p class="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
        Engine Capabilities
      </p>
      <h2 class="font-display mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
        Built for Cloud Security &amp; Platform Engineering Teams
      </h2>
    </div>
    <p class="max-w-md text-sm text-slate-600 dark:text-slate-400">
      Click any enterprise preset below to explore its live identity graph, or paste your own IAM
      JSON / K8s YAML in the compiler.
    </p>
  </div>

  <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
    {#each bentoCards as card, idx (card.title)}
      {@const Icon = card.icon}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.35, delay: idx * 0.06 }}
        whileHover={{ y: -4 }}
        class={`group rounded-2xl border bg-gradient-to-br p-5 transition hover:shadow-lg ${card.accent} bg-white dark:bg-slate-900/70`}
      >
        <div class="flex items-center justify-between">
          <div class="rounded-xl bg-white/90 p-2.5 shadow-sm dark:bg-slate-900">
            <Icon class="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {card.tag}
          </span>
        </div>
        <h3 class="font-display mt-4 text-base font-bold text-slate-900 dark:text-white">
          {card.title}
        </h3>
        <p class="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {card.description}
        </p>
      </motion.div>
    {/each}
  </div>

  <!-- Quick Preset Topology Launchers -->
  <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {#each [
      { id: 'fintech-aws-eks', title: 'FinTech AWS + EKS', badge: 'PCI-DSS · 8 Nodes', risk: 'HIGH RISK' },
      { id: 'healthcare-hipaa-lakehouse', title: 'HIPAA Clinical Lakehouse', badge: 'Healthcare · 5 Nodes', risk: 'HIGH RISK' },
      { id: 'saas-k8s-mesh', title: 'Multi-Tenant K8s Mesh', badge: 'RBAC + Vault · 4 Nodes', risk: 'CRITICAL' },
      { id: 'zero-trust-reference', title: 'Zero-Trust Reference', badge: 'Hardened · 3 Nodes', risk: 'VERIFIED' },
    ] as preset (preset.id)}
      <button
        type="button"
        onclick={() => onLaunchWorkbench(preset.id)}
        class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-indigo-500/60"
      >
        <div class="flex w-full items-center justify-between">
          <span class="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            {preset.badge}
          </span>
          <span
            class={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              preset.risk === 'VERIFIED'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
            }`}
          >
            {preset.risk}
          </span>
        </div>
        <div class="mt-3 flex items-center justify-between">
          <span class="font-display text-sm font-bold text-slate-900 dark:text-white">
            {preset.title}
          </span>
          <ArrowRight class="h-4 w-4 text-indigo-500" />
        </div>
      </button>
    {/each}
  </div>
</section>
