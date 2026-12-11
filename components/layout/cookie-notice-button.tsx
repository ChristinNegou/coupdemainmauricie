"use client";

export const COOKIE_NOTICE_KEY = "temoins-avis-v1";

export function CookieNoticeButton() {
  return (
    <button
      type="button"
      className="text-ink focus-visible:ring-signal h-11 rounded-lg bg-white px-5 text-sm font-semibold outline-none hover:bg-white/90 focus-visible:ring-2"
      onClick={() => {
        try {
          window.localStorage.setItem(COOKIE_NOTICE_KEY, new Date().toISOString());
        } catch {
          /* stockage indisponible : l'avis est masqué pour cette page seulement */
        }
        document.documentElement.dataset.temoins = "vu";
      }}
    >
      J&apos;ai compris
    </button>
  );
}
