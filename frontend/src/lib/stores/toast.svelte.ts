export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

class ToastStore {
  items = $state<ToastItem[]>([]);

  push(title: string, tone: ToastTone = "info", description?: string) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.items = [...this.items, { id, title, tone, description }];
    setTimeout(() => {
      this.dismiss(id);
    }, 3800);
  }

  dismiss(id: string) {
    this.items = this.items.filter((t) => t.id !== id);
  }
}

export const toastStore = new ToastStore();
