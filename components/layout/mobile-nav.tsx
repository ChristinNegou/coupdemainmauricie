"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { mainNav } from "@/lib/site-config";

import { AccountLink } from "./account-link";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState<string | null>(null);
  const pathname = usePathname();
  const panelId = useId();

  // Referme le menu après une navigation.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cn(buttonVariants({ variant: "ghost" }), "size-10")}
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        <span className="sr-only">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
      </button>
      <nav
        id={panelId}
        aria-label="Navigation mobile"
        hidden={!open}
        className="bg-background absolute inset-x-0 top-16 border-b shadow-sm"
      >
        <ul className="mx-auto flex max-w-6xl flex-col px-4 py-2">
          {mainNav.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="text-ink block border-b py-3 text-base font-medium last:border-0"
              >
                {item.label}
              </Link>
            </li>
          ))}
          <li className="border-b py-2">
            <AccountLink className="-ml-3 h-11 text-base" />
          </li>
          <li className="py-3">
            <Link
              href="/reserver"
              onClick={() => setOpen(false)}
              className={cn(buttonVariants(), "h-11 w-full text-base font-semibold")}
            >
              Réserver
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
