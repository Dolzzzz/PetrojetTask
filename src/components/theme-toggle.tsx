"use client";

const STORAGE_KEY = "pj-theme";

/**
 * Light/dark switch.
 *
 * Both icons are always rendered and CSS picks which one is visible (see
 * globals.css), so the markup is identical on the server and the client - no
 * hydration mismatch, and no flash of the wrong icon before hydration.
 */
export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const explicit = root.dataset.theme;
    const current =
      explicit ??
      (window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light");
    const next = current === "dark" ? "light" : "dark";

    // Suppress transitions for the frame in which the tokens change - see the
    // .theme-switching note in globals.css.
    root.classList.add("theme-switching");
    root.dataset.theme = next;

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });

    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode or storage disabled - the toggle still works for this
      // page view, it just will not be remembered.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title="Toggle light / dark"
      aria-label="Toggle light or dark theme"
      className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:bg-surface-2 hover:text-text"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden
        className="icon-sun size-4"
      >
        <circle cx="10" cy="10" r="3.4" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M10 2.6v1.8M10 15.6v1.8M17.4 10h-1.8M4.4 10H2.6m12.44-5.04-1.27 1.27M6.43 13.57l-1.27 1.27m10.11 0-1.27-1.27M6.43 6.43 5.16 5.16"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
      <svg
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden
        className="icon-moon size-4"
      >
        <path
          d="M16.5 12.4A6.9 6.9 0 0 1 7.6 3.5a6.9 6.9 0 1 0 8.9 8.9Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
