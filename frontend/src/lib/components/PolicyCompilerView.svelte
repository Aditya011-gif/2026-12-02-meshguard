<script lang="ts">
  import { FileCode2, Play, Copy, AlertCircle, CheckCircle2, Upload } from 'lucide-svelte';
  import type { GraphNode, ParsedPolicyResult } from '../types';
  import { apiClient } from '../api/client';
  import { toastStore } from '../stores/toast.svelte';

  let {
    crownJewels = [],
    onInjectIntoGraph,
  }: {
    crownJewels: GraphNode[];
    onInjectIntoGraph: (rawPolicy: string, principalName: string, targetCrownJewelId: string) => void;
  } = $props();

  const SAMPLE_IAM_JSON = `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "LegacyCiPassRole",
      "Effect": "Allow",
      "Action": ["iam:PassRole", "sts:AssumeRole", "secretsmanager:GetSecretValue"],
      "Resource": "*"
    }
  ]
}`;

  const SAMPLE_K8S_YAML = `apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: rogue-ci-operator
  namespace: prod-checkout
rules:
  - apiGroups: [""]
    resources: ["secrets", "pods/exec"]
    verbs: ["*"]`;

  let rawPolicy = $state(SAMPLE_IAM_JSON);
  let principalName = $state('partner-ci-runner');
  let targetCrownJewelId = $state('');
  let outputTab = $state<'findings' | 'json' | 'terraform'>('findings');

  let loading = $state(false);
  let errorMsg = $state<string | null>(null);
  let result = $state<ParsedPolicyResult | null>(null);

  $effect(() => {
    if (!targetCrownJewelId && crownJewels.length > 0) {
      targetCrownJewelId = crownJewels[0].id;
    }
  });

  async function runParse() {
    loading = true;
    errorMsg = null;
    try {
      result = await apiClient.parsePolicy({
        rawPolicy,
        principalName,
        targetCrownJewelId: targetCrownJewelId || undefined,
      });
      toastStore.push(
        `Analyzed ${result.statementCount} statement(s)`,
        result.findings.length > 0 ? 'warning' : 'success',
        `${result.findings.length} privilege findings detected.`,
      );
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to parse policy payload.';
      toastStore.push('Policy parse error', 'error', errorMsg);
    } finally {
      loading = false;
    }
  }

  async function copyOutput(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toastStore.push(`${label} copied`, 'success');
    } catch {
      toastStore.push('Clipboard copy failed', 'warning');
    }
  }
</script>

<div class="grid gap-6 lg:grid-cols-12">
  <!-- Left: Editor -->
  <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/90">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3.5 dark:border-slate-800">
      <div>
        <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          Policy-as-Code Compiler
        </p>
        <h2 class="font-display text-base font-bold text-slate-900 dark:text-white">
          AWS IAM JSON / Kubernetes RBAC YAML Input
        </h2>
      </div>
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          onclick={() => {
            rawPolicy = SAMPLE_IAM_JSON;
            principalName = 'partner-ci-runner';
          }}
          class="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          AWS IAM Sample
        </button>
        <button
          type="button"
          onclick={() => {
            rawPolicy = SAMPLE_K8S_YAML;
            principalName = 'rogue-ci-operator';
          }}
          class="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          K8s RBAC Sample
        </button>
      </div>
    </div>

    <div class="mt-4 grid gap-3 sm:grid-cols-2">
      <label class="block text-xs">
        <span class="font-semibold text-slate-700 dark:text-slate-300">Principal / Role Label</span>
        <input
          bind:value={principalName}
          type="text"
          placeholder="e.g. partner-ci-runner"
          class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </label>

      <label class="block text-xs">
        <span class="font-semibold text-slate-700 dark:text-slate-300">Simulated Target Asset</span>
        <select
          bind:value={targetCrownJewelId}
          class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {#each crownJewels as cj (cj.id)}
            <option value={cj.id}>{cj.label}</option>
          {/each}
        </select>
      </label>
    </div>

    <label class="mt-3 block text-xs">
      <span class="font-semibold text-slate-700 dark:text-slate-300">Raw Policy Payload</span>
      <textarea
        bind:value={rawPolicy}
        rows={13}
        spellcheck="false"
        class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none dark:border-slate-700"
      ></textarea>
    </label>

    <div class="mt-4 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        disabled={loading}
        onclick={runParse}
        class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60"
      >
        <Play class="h-3.5 w-3.5" />
        <span>{loading ? 'Analyzing...' : 'Analyze & Compile Least-Privilege'}</span>
      </button>

      <button
        type="button"
        disabled={loading || !targetCrownJewelId}
        onclick={() => onInjectIntoGraph(rawPolicy, principalName, targetCrownJewelId)}
        class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-50 dark:text-indigo-300"
      >
        <Upload class="h-3.5 w-3.5" />
        <span>Inject into Live Attack Graph</span>
      </button>
    </div>
  </div>

  <!-- Right: Output -->
  <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/90">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3.5 dark:border-slate-800">
      <div class="flex items-center gap-1.5">
        {#each [
          { id: 'findings', label: 'Findings & Risk' },
          { id: 'json', label: 'Hardened Policy' },
          { id: 'terraform', label: 'Terraform HCL' },
        ] as tab (tab.id)}
          <button
            type="button"
            onclick={() => (outputTab = tab.id as 'findings' | 'json' | 'terraform')}
            class={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              outputTab === tab.id
                ? 'bg-slate-900 text-white dark:bg-indigo-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        {/each}
      </div>

      {#if result}
        <span
          class={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
            result.riskScore >= 70
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
              : result.riskScore >= 35
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
          }`}
        >
          Policy Risk: {result.riskScore}/100
        </span>
      {/if}
    </div>

    {#if loading}
      <div class="mt-5 space-y-3">
        <div class="skeleton-shimmer h-16 rounded-xl"></div>
        <div class="skeleton-shimmer h-24 rounded-xl"></div>
        <div class="skeleton-shimmer h-20 rounded-xl"></div>
      </div>
    {:else if errorMsg}
      <div class="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
        <div class="flex items-center gap-2 font-semibold">
          <AlertCircle class="h-4 w-4" />
          <span>Unable to compile policy</span>
        </div>
        <p class="mt-1">{errorMsg}</p>
        <button
          type="button"
          onclick={runParse}
          class="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500"
        >
          Retry Analysis
        </button>
      </div>
    {:else if !result}
      <div class="flex h-72 flex-col items-center justify-center text-center">
        <FileCode2 class="h-9 w-9 text-indigo-500/70" />
        <p class="font-display mt-3 text-sm font-bold text-slate-900 dark:text-white">
          Ready to Compile Policy-as-Code
        </p>
        <p class="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          Click "Analyze &amp; Compile Least-Privilege" to detect privilege-escalation primitives and
          generate scoped IAM JSON or Terraform HCL.
        </p>
      </div>
    {:else if outputTab === 'findings'}
      <div class="mt-4 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
        {#if result.findings.length === 0}
          <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
            <CheckCircle2 class="mx-auto h-6 w-6 text-emerald-500" />
            <p class="mt-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              No Over-Permissive Grants Detected
            </p>
            <p class="mt-1 text-xs text-emerald-600/80 dark:text-emerald-400/80">
              All statements appear resource-scoped with conditional guardrails.
            </p>
          </div>
        {:else}
          {#each result.findings as finding (finding.id)}
            <div class="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {finding.ruleId} · {finding.mechanism}
                </span>
                <span
                  class={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    finding.severity === 'CRITICAL'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {finding.severity}
                </span>
              </div>
              <h4 class="mt-1 text-xs font-bold text-slate-900 dark:text-white">{finding.title}</h4>
              <p class="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{finding.description}</p>
              <p class="mt-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Fix: {finding.remediationHint}
              </p>
            </div>
          {/each}
        {/if}
      </div>
    {:else if outputTab === 'json'}
      <div class="mt-4">
        <div class="mb-2 flex items-center justify-between">
          <span class="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Compiled Least-Privilege ({result.format.toUpperCase()})
          </span>
          <button
            type="button"
            onclick={() => result && copyOutput(result.leastPrivilegeJson, 'Hardened policy')}
            class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Copy class="h-3 w-3" /> Copy
          </button>
        </div>
        <pre class="max-h-[340px] overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-[11.5px] text-emerald-300">{result.leastPrivilegeJson}</pre>
      </div>
    {:else}
      <div class="mt-4">
        <div class="mb-2 flex items-center justify-between">
          <span class="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Terraform HCL Resource
          </span>
          <button
            type="button"
            onclick={() => result && copyOutput(result.terraformHcl, 'Terraform HCL')}
            class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Copy class="h-3 w-3" /> Copy
          </button>
        </div>
        <pre class="max-h-[340px] overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-[11.5px] text-cyan-300">{result.terraformHcl}</pre>
      </div>
    {/if}
  </div>
</div>
