"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

export function ThemeToggle({
  toLightLabel = "Passer en thème clair",
  toDarkLabel = "Passer en thème sombre",
}: {
  toLightLabel?: string;
  toDarkLabel?: string;
}) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "light" || current === "dark") {
      setTheme(current);
    } else {
      setTheme(window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    }
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("arbitra-theme", next);
      document.cookie = `arbitra-theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Storage unavailable
    }
    setTheme(next);
  }

  const isDark = theme === "dark";
  const label = isDark ? toLightLabel : toDarkLabel;
  return (
    <button type="button" className="md-icon-button md-state" onClick={toggle} aria-label={label} title={label}>
      <span className="md-icon" aria-hidden>
        {isDark ? "light_mode" : "dark_mode"}
      </span>
    </button>
  );
}
