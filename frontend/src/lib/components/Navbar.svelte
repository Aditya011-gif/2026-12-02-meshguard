<script lang="ts">
  import { Shield, Command, Sun, Moon, Menu, X, Network, FileCode2, History, Sparkles } from 'lucide-svelte';
  import { themeStore } from '../stores/theme.svelte';

  export type AppTab = 'overview' | 'workbench' | 'compiler' | 'ledger';

  let {
    activeTab = $bindable<AppTab>('overview'),
    onOpenPalette,
    blastRadiusScore = 0,
  }: {
    activeTab: AppTab;
    onOpenPalette: () => void;
    blastRadiusScore?: number;
  } = $props();

  let mobileMenuOpen = $state(false);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Sparkles }> = [
    { id: 'overview', label: 'Overview', icon: Sparkles },
    { id: 'workbench', label: 'Blast-Radius Graph', icon: Network },
    { id: 'compiler', label: 'Policy Compiler', icon: FileCode2 },
    { id: 'ledger', label: 'Audit Ledger', icon: History },
  ];

  function selectTab(tab: AppTab) {
    activeTab = tab;
    mobileMenuOpen = false;
  }
</script>

<header
  class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/80"
>
  <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
    <button
      type="button"
      onclick={() => selectTab('overview')}
      class="group flex items-center gap-2.5 text-left focus:outline-none"
    >
      <div
        class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-md shadow-indigo-500/20 transition group-hover:scale-105"
      >
        <Shield class="h-4.5 w-4.5" />
      </div>
      <div>
        <div class="flex items-center gap-2">
          <span class="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
            MeshGuard
          </span>
          <span
            class="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-medium text-indigo-700 sm:inline-block dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
          >
            IAM ENGINE
          </span>
        </div>
        <p class="hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
          Zero-Trust Blast-Radius & Policy Compiler
        </p>
      </div>
    </button>

    <nav class="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
      {#each navItems as item (item.id)}
        {@const Icon = item.icon}
        <button
          type="button"
          onclick={() => selectTab(item.id)}
          class={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            activeTab === item.id
              ? 'bg-slate-900 text-white shadow-sm dark:bg-indigo-600 dark:text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
          }`}
        >
          <Icon class="h-3.5 w-3.5" />
          <span>{item.label}</span>
        </button>
      {/each}
    </nav>

    <div class="flex items-center gap-2">
      <div
        class="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium lg:flex dark:border-slate-800 dark:bg-slate-900"
      >
        <span
          class={`h-2 w-2 rounded-full ${
            blastRadiusScore >= 70
              ? 'bg-rose-500'
              : blastRadiusScore >= 35
                ? 'bg-amber-500'
                : 'bg-emerald-500'
          }`}
        ></span>
        <span class="text-slate-500 dark:text-slate-400">Blast Radius</span>
        <span class="font-mono font-semibold text-slate-900 dark:text-slate-100">
          {blastRadiusScore}/100
        </span>
      </div>

      <button
        type="button"
        onclick={onOpenPalette}
        class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-white"
        aria-label="Open command palette"
      >
        <Command class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">Search</span>
        <kbd class="hidden rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] sm:inline dark:bg-slate-800">
          ⌘K
        </kbd>
      </button>

      <button
        type="button"
        onclick={() => themeStore.toggle()}
        aria-label="Toggle dark mode"
        class="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        {#if themeStore.mode === 'dark'}
          <Sun class="h-4 w-4" />
        {:else}
          <Moon class="h-4 w-4" />
        {/if}
      </button>

      <button
        type="button"
        onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
        aria-label="Toggle mobile menu"
        class="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      >
        {#if mobileMenuOpen}
          <X class="h-4 w-4" />
        {:else}
          <Menu class="h-4 w-4" />
        {/if}
      </button>
    </div>
  </div>

  {#if mobileMenuOpen}
    <div class="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-950">
      <div class="flex flex-col gap-1">
        {#each navItems as item (item.id)}
          {@const Icon = item.icon}
          <button
            type="button"
            onclick={() => selectTab(item.id)}
            class={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium ${
              activeTab === item.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Icon class="h-4 w-4" />
            <span>{item.label}</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}
</header>
