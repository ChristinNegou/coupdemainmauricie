import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";

import { formatCentsExact, formatHours, formatMinutes, formatRate, formatTime } from "@/lib/format";
import { siteConfig } from "@/lib/site-config";

export type InvoiceDocumentData = {
  invoiceNumber: string;
  issuedAt: Date;
  bookingNumber: string;
  business: {
    name: string;
    gstNumber: string | null;
    qstNumber: string | null;
    /** Affiché seulement pour un service de plomberie. */
    rbqNumber: string | null;
  };
  client: { name: string; email: string; phone: string };
  serviceName: string;
  /** Date longue déjà formatée (« mardi 12 janvier 2027 »). */
  scheduledDateLabel: string;
  startTime: string;
  workers: number;
  estimatedHours: number;
  address: string;
  billableMinutes: number;
  hourlyRateCents: number;
  laborCents: number;
  travelFeeCents: number;
  subtotalCents: number;
  taxesEnabled: boolean;
  gstRate: number;
  qstRate: number;
  gstCents: number;
  qstCents: number;
  totalCents: number;
  paidCents: number;
  paidAt: Date;
};

const BRAND = siteConfig.brandColor;
const INK = "#111827";
const MUTED = "#4B5563";

const styles = StyleSheet.create({
  page: { padding: 48, fontSize: 10, fontFamily: "Helvetica", color: INK, lineHeight: 1.4 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  brand: {
    fontSize: 18,
    lineHeight: 1.2,
    marginBottom: 4,
    fontFamily: "Helvetica-Bold",
    color: BRAND,
  },
  muted: { color: MUTED },
  title: {
    fontSize: 22,
    lineHeight: 1.2,
    marginBottom: 4,
    fontFamily: "Helvetica-Bold",
    textAlign: "right",
  },
  section: { marginBottom: 18 },
  label: { fontFamily: "Helvetica-Bold", marginBottom: 2 },
  columns: { flexDirection: "row", gap: 24, marginBottom: 18 },
  column: { flex: 1 },
  tableHead: {
    flexDirection: "row",
    borderBottomWidth: 1.5,
    borderBottomColor: INK,
    paddingBottom: 4,
    fontFamily: "Helvetica-Bold",
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#D1D5DB",
    paddingVertical: 6,
  },
  desc: { flex: 1 },
  amount: { width: 100, textAlign: "right" },
  totals: { marginTop: 10, marginLeft: "auto", width: 240 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1.5,
    borderTopColor: INK,
    marginTop: 4,
    paddingTop: 4,
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    lineHeight: 1.4,
  },
  paid: {
    marginTop: 18,
    padding: 10,
    backgroundColor: "#EFF6FF",
    borderLeftWidth: 3,
    borderLeftColor: BRAND,
  },
  footer: {
    position: "absolute",
    bottom: 32,
    left: 48,
    right: 48,
    fontSize: 8,
    color: MUTED,
    textAlign: "center",
  },
});

const dateFormat = new Intl.DateTimeFormat("fr-CA", {
  timeZone: siteConfig.timeZone,
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Helvetica (WinAnsi) n'a pas l'espace fine insécable : on la remplace. */
function pdfText(value: string): string {
  return value.replace(/[  ]/g, " ");
}

const money = (cents: number) => pdfText(formatCentsExact(cents));

function Line({ label, cents }: { label: string; cents: number }) {
  return (
    <View style={styles.row}>
      <Text style={styles.desc}>{pdfText(label)}</Text>
      <Text style={styles.amount}>{money(cents)}</Text>
    </View>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.totalRow}>
      <Text>{pdfText(label)}</Text>
      <Text>{value}</Text>
    </View>
  );
}

export function InvoiceDocument({ data }: { data: InvoiceDocumentData }) {
  const workersLabel = data.workers > 1 ? `${data.workers} travailleurs` : "1 travailleur";
  const registered = data.taxesEnabled && data.business.gstNumber && data.business.qstNumber;

  return (
    <Document title={`Facture ${data.invoiceNumber}`} author={data.business.name} language="fr-CA">
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{data.business.name}</Text>
            <Text style={styles.muted}>{siteConfig.city} (Québec)</Text>
            <Text style={styles.muted}>{siteConfig.phone}</Text>
            <Text style={styles.muted}>{siteConfig.email}</Text>
            <Text style={styles.muted}>{siteConfig.domain}</Text>
          </View>
          <View>
            <Text style={styles.title}>Facture</Text>
            <Text style={{ textAlign: "right" }}>{data.invoiceNumber}</Text>
            <Text style={[styles.muted, { textAlign: "right" }]}>
              Émise le {pdfText(dateFormat.format(data.issuedAt))}
            </Text>
            <Text style={[styles.muted, { textAlign: "right" }]}>
              Réservation {data.bookingNumber}
            </Text>
          </View>
        </View>

        <View style={styles.columns}>
          <View style={styles.column}>
            <Text style={styles.label}>Facturé à</Text>
            <Text>{data.client.name}</Text>
            <Text style={styles.muted}>{data.client.email}</Text>
            <Text style={styles.muted}>{data.client.phone}</Text>
          </View>
          <View style={styles.column}>
            <Text style={styles.label}>Service</Text>
            <Text>{data.serviceName}</Text>
            <Text style={styles.muted}>
              {pdfText(`${data.scheduledDateLabel}, ${formatTime(data.startTime)}`)}
            </Text>
            <Text style={styles.muted}>{data.address}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.tableHead}>
            <Text style={styles.desc}>Description</Text>
            <Text style={styles.amount}>Montant</Text>
          </View>
          <Line
            label={`${data.serviceName} : ${workersLabel}, ${formatMinutes(data.billableMinutes)} à ${formatCentsExact(data.hourlyRateCents)}/h (durée réservée : ${formatHours(data.estimatedHours)})`}
            cents={data.laborCents}
          />
          {data.travelFeeCents > 0 ? (
            <Line label="Frais de déplacement" cents={data.travelFeeCents} />
          ) : null}

          <View style={styles.totals}>
            <TotalRow label="Sous-total" value={money(data.subtotalCents)} />
            {registered ? (
              <>
                <TotalRow
                  label={`TPS (${formatRate(data.gstRate)})`}
                  value={money(data.gstCents)}
                />
                <TotalRow
                  label={`TVQ (${formatRate(data.qstRate)})`}
                  value={money(data.qstCents)}
                />
              </>
            ) : null}
            <View style={styles.grandTotal}>
              <Text>Total</Text>
              <Text>{money(data.totalCents)}</Text>
            </View>
            <TotalRow label="Payé par carte" value={money(data.paidCents)} />
            <TotalRow label="Solde dû" value={money(data.totalCents - data.paidCents)} />
          </View>
        </View>

        <View style={styles.paid}>
          <Text>
            {pdfText(
              `Payé en entier le ${dateFormat.format(data.paidAt)}. Prix fixe : aucun montant supplémentaire ne sera facturé pour ce service.`,
            )}
          </Text>
        </View>

        <View style={styles.footer} fixed>
          {registered ? (
            <Text>
              {`N° TPS : ${data.business.gstNumber} · N° TVQ : ${data.business.qstNumber}`}
            </Text>
          ) : (
            <Text>Fournisseur non inscrit aux taxes (TPS/TVQ non perçues).</Text>
          )}
          {data.business.rbqNumber ? (
            <Text>{`Licence RBQ : ${data.business.rbqNumber}`}</Text>
          ) : null}
          <Text>{`${data.business.name} · ${siteConfig.phone} · ${siteConfig.email}`}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(data: InvoiceDocumentData): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument data={data} />);
}
