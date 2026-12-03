<script lang="ts">
  import { motion, AnimatePresence } from '@humanspeak/svelte-motion';
  import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-svelte';
  import { toastStore } from '../stores/toast.svelte';
</script>

<div
  class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
  role="region"
  aria-label="Notifications"
>
  <AnimatePresence>
    {#each toastStore.items as item (item.id)}
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={{ duration: 0.2 }}
        class="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white/95 p-3.5 shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div class="mt-0.5 shrink-0">
          {#if item.tone === 'success'}
            <CheckCircle2 class="h-4 w-4 text-emerald-500" />
          {:else if item.tone === 'warning'}
            <AlertTriangle class="h-4 w-4 text-amber-500" />
          {:else if item.tone === 'error'}
            <XCircle class="h-4 w-4 text-rose-500" />
          {:else}
            <Info class="h-4 w-4 text-indigo-500" />
          {/if}
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
          {#if item.description}
            <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{item.description}</p>
          {/if}
        </div>
        <button
          type="button"
          onclick={() => toastStore.dismiss(item.id)}
          aria-label="Dismiss notification"
          class="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </motion.div>
    {/each}
  </AnimatePresence>
</div>
