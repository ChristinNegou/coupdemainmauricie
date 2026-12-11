import Link from "next/link";

import { AdminNav } from "@/components/admin/admin-nav";
import { siteConfig } from "@/lib/site-config";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <a
        href="#contenu"
        className="focus:bg-primary sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3 focus:text-white"
      >
        Aller au contenu
      </a>
      <header className="bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/admin" className="font-extrabold [font-stretch:75%]">
            {siteConfig.name} — Administration
          </Link>
          <div className="flex gap-4 text-sm">
            <Link href="/" className="text-white/80 hover:text-white hover:underline">
              Voir le site
            </Link>
            <Link href="/compte" className="text-white/80 hover:text-white hover:underline">
              Mon compte
            </Link>
          </div>
        </div>
      </header>
      <AdminNav />
      <main id="contenu" className="bg-surface/40 flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</div>
      </main>
    </>
  );
}
