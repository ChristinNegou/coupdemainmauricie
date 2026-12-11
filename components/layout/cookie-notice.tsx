import Link from "next/link";

import { CookieNoticeButton, COOKIE_NOTICE_KEY } from "./cookie-notice-button";

/**
 * Avis sur les témoins (Loi 25). Le site ne dépose que des témoins nécessaires
 * (session, sécurité) : aucun consentement n'est requis pour eux. Si un outil de mesure
 * d'audience est ajouté plus tard, il devra rester désactivé tant que le visiteur n'a
 * pas accepté (ajouter alors un bouton « Refuser »).
 *
 * Rendu dans le HTML initial (pas d'apparition tardive ni d'impact sur le LCP) ; masqué
 * avant l'affichage par le script de COOKIE_NOTICE_SCRIPT si l'avis a déjà été vu.
 */
export const COOKIE_NOTICE_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(COOKIE_NOTICE_KEY)}))document.documentElement.dataset.temoins="vu"}catch(e){document.documentElement.dataset.temoins="vu"}`;

export function CookieNotice() {
  return (
    <section
      aria-label="Témoins"
      className="cookie-notice bg-ink fixed inset-x-0 bottom-0 z-50 border-t border-white/10 text-white shadow-lg"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
        <p className="flex-1 text-sm text-white/90">
          Ce site utilise seulement les témoins nécessaires (connexion, sécurité), aucun témoin de
          mesure d&apos;audience.{" "}
          <Link href="/confidentialite" className="font-semibold text-white underline">
            En savoir plus
          </Link>
        </p>
        <CookieNoticeButton />
      </div>
    </section>
  );
}
