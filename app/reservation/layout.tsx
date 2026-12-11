import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function ReservationLayout({ children }: LayoutProps<"/reservation">) {
  return (
    <>
      <SiteHeader />
      <main id="contenu" className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
