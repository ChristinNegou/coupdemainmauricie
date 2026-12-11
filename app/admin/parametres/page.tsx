import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading, PageTitle } from "@/components/admin/page-title";
import { getSettingsAdmin } from "@/lib/data/admin";
import { centsToInput } from "@/lib/money-input";

import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Paramètres", robots: { index: false } };

/** 0.09975 → « 9,975 » */
function rateToPercent(rate: number): string {
  const thousandths = Math.round(rate * 100000); // pourcentage × 1000
  const whole = Math.trunc(thousandths / 1000);
  const frac = String(thousandths % 1000)
    .padStart(3, "0")
    .replace(/0+$/, "");
  return frac ? `${whole},${frac}` : String(whole);
}

export default function SettingsPage() {
  return (
    <>
      <PageTitle>Paramètres</PageTitle>
      <Suspense fallback={<Loading />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const s = await getSettingsAdmin(); // revérifie le rôle admin
  return (
    <SettingsForm
      initial={{
        businessName: s.business_name,
        taxesEnabled: s.taxes_enabled,
        gstNumber: s.gst_number ?? "",
        qstNumber: s.qst_number ?? "",
        gstRate: rateToPercent(Number(s.gst_rate)),
        qstRate: rateToPercent(Number(s.qst_rate)),
        plumbingEnabled: s.plumbing_enabled,
        rbqLicenseNumber: s.rbq_license_number ?? "",
        travelFee: centsToInput(s.travel_fee_cents),
        cancellationHours: s.cancellation_hours,
        minNoticeHours: s.min_notice_hours,
        bookingHorizonDays: s.booking_horizon_days,
        privacyOfficerName: s.privacy_officer_name ?? "",
        privacyOfficerEmail: s.privacy_officer_email ?? "",
      }}
    />
  );
}
