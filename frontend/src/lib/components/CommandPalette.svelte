<script lang="ts">
  import { motion, AnimatePresence } from '@humanspeak/svelte-motion';
  import {
    Search,
    ShieldCheck,
    Network,
    FileCode2,
    History,
    SunMoon,
    Sparkles,
    Download,
    CornerDownLeft,
  } from 'lucide-svelte';

  export interface CommandAction {
    id: string;
    label: string;
    category: string;
    shortcut?: string;
    run: () => void;
  }

  let {
    open = $bindable(false),
    actions = [],
  }: {
    open: boolean;
    actions: CommandAction[];
  } = $props();

  let query = $state('');
  let activeIndex = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);

  const filtered = $derived(
    actions.filter(
      (a) =>
        a.label.toLowerCase().includes(query.toLowerCase()) ||
        a.category.toLowerCase().includes(query.toLowerCase()),
    ),
  );

  $effect(() => {
    if (open) {
      query = '';
      activeIndex = 0;
      setTimeout(() => inputEl?.focus(), 20);
    }
  });

  function handleKeyDown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open = !open;
      return;
    }
    if (!open) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      open = false;
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = filtered.length > 0 ? (activeIndex + 1) % filtered.length : 0;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex =
        filtered.length > 0 ? (activeIndex - 1 + filtered.length) % filtered.length : 0;
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
      open = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} />

<AnimatePresence>
  {#if open}
    <div
      class="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <button
        type="button"
        class="fixed inset-0 cursor-default"
        aria-label="Close command palette"
        onclick={() => (open = false)}
      ></button>

      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ duration: 0.16 }}
        class="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search class="h-4 w-4 text-slate-400" />
          <input
            bind:this={inputEl}
            bind:value={query}
            type="text"
            placeholder="Jump to topology, apply chokepoint patches, toggle theme..."
            class="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <kbd
            class="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
          >
            ESC
          </kbd>
        </div>

        <div class="max-h-80 overflow-y-auto p-2">
          {#if filtered.length === 0}
            <div class="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching commands for "{query}".
            </div>
          {:else}
            {#each filtered as action, index (action.id)}
              <button
                type="button"
                onclick={() => {
                  action.run();
                  open = false;
                }}
                onmouseenter={() => (activeIndex = index)}
                class={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  index === activeIndex
                    ? 'bg-indigo-600/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <div class="flex items-center gap-2.5">
                  {#if action.category === 'Navigation'}
                    <Network class="h-4 w-4 opacity-70" />
                  {:else if action.category === 'Remediation'}
                    <ShieldCheck class="h-4 w-4 text-emerald-500" />
                  {:else if action.category === 'Policy'}
                    <FileCode2 class="h-4 w-4 opacity-70" />
                  {:else if action.category === 'Ledger'}
                    <History class="h-4 w-4 opacity-70" />
                  {:else if action.category === 'Export'}
                    <Download class="h-4 w-4 opacity-70" />
                  {:else if action.category === 'Appearance'}
                    <SunMoon class="h-4 w-4 opacity-70" />
                  {:else}
                    <Sparkles class="h-4 w-4 opacity-70" />
                  {/if}
                  <div>
                    <div class="font-medium">{action.label}</div>
                    <div class="text-[11px] text-slate-500 dark:text-slate-400">
                      {action.category}
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5">
                  {#if action.shortcut}
                    <kbd
                      class="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                    >
                      {action.shortcut}
                    </kbd>
                  {/if}
                  {#if index === activeIndex}
                    <CornerDownLeft class="h-3.5 w-3.5 opacity-60" />
                  {/if}
                </div>
              </button>
            {/each}
          {/if}
        </div>
      </motion.div>
    </div>
  {/if}
</AnimatePresence>
