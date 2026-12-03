class ThemeStore {
  mode = $state<"light" | "dark">("dark");

  init() {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("meshguard-theme");
    if (saved === "light" || saved === "dark") {
      this.mode = saved;
    } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
      this.mode = "light";
    } else {
      this.mode = "dark";
    }
    this.apply();
  }

  toggle() {
    this.mode = this.mode === "dark" ? "light" : "dark";
    if (typeof window !== "undefined") {
      window.localStorage.setItem("meshguard-theme", this.mode);
    }
    this.apply();
  }

  private apply() {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (this.mode === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }
}

export const themeStore = new ThemeStore();
