"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/reservations", label: "Réservations" },
  { href: "/admin/calendrier", label: "Calendrier" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/disponibilites", label: "Disponibilités" },
  { href: "/admin/parametres", label: "Paramètres" },
  { href: "/admin/exports", label: "Exports" },
];

/** Le chemin courant est une donnée de requête : lu sous <Suspense> (Next 16). */
export function AdminNav() {
  return (
    <Suspense fallback={<NavList pathname="" />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <NavList pathname={usePathname()} />;
}

function NavList({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Administration" className="border-b bg-white">
      <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
        {LINKS.map((link) => {
          const active =
            link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-block border-b-2 px-3 py-3 text-sm font-medium whitespace-nowrap",
                  active
                    ? "border-primary text-ink"
                    : "text-muted-foreground hover:text-ink border-transparent",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
