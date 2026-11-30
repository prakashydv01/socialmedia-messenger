"use client";
import { useEffect, useState } from "react";

type Theme = "system" | "light" | "dark";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {}
  }, []);

  function pick(next: Theme) {
    setTheme(next);
    const root = document.documentElement;
    try {
      if (next === "system") { localStorage.removeItem("theme"); delete root.dataset.theme; }
      else { localStorage.setItem("theme", next); root.dataset.theme = next; }
    } catch {}
  }

  return (
    <div className="theme" role="group" aria-label="Color theme">
      {(["system", "light", "dark"] as Theme[]).map((t) => (
        <button key={t} type="button" aria-pressed={theme === t} onClick={() => pick(t)}>
          {t[0].toUpperCase() + t.slice(1)}
        </button>
      ))}
    </div>
  );
}
