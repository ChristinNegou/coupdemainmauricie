import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";

import { siteConfig } from "@/lib/site-config";

/**
 * Gabarit commun des courriels transactionnels (MANUEL §8) : nom de l'entreprise,
 * couleur de marque, coordonnées, numéro RBQ si plomberie, lien vers le compte.
 */
export type BookingEmailProps = {
  preview: string;
  heading: string;
  paragraphs: string[];
  details?: { label: string; value: string }[];
  action?: { label: string; href: string };
  /** Petit texte sous les détails (politique d'annulation, etc.). */
  note?: string;
  footer: {
    businessName: string;
    rbqNumber?: string | null;
    /** Lien « Mon compte » si le client a un compte. */
    accountUrl?: string | null;
    /** Lien signé « Gérer ma réservation » (voir, facture, annuler). */
    manageUrl?: string | null;
  };
};

const BRAND = siteConfig.brandColor;

const s = {
  body: {
    backgroundColor: "#F3F4F6",
    fontFamily: "Helvetica, Arial, sans-serif",
    color: "#111827",
    margin: 0,
    padding: "24px 0",
  },
  container: { backgroundColor: "#FFFFFF", maxWidth: "560px", borderRadius: "8px" },
  band: { backgroundColor: BRAND, borderRadius: "8px 8px 0 0", padding: "16px 28px" },
  brand: { color: "#FFFFFF", fontSize: "18px", fontWeight: 700, margin: 0 },
  content: { padding: "8px 28px 24px" },
  heading: { fontSize: "22px", lineHeight: "28px", margin: "20px 0 12px" },
  text: { fontSize: "15px", lineHeight: "23px", margin: "0 0 12px" },
  details: {
    border: "1px solid #E5E7EB",
    borderRadius: "6px",
    padding: "8px 16px",
    margin: "8px 0 16px",
  },
  label: {
    fontSize: "13px",
    color: "#4B5563",
    padding: "5px 12px 5px 0",
    width: "38%",
    verticalAlign: "top",
  },
  value: { fontSize: "14px", fontWeight: 600, padding: "5px 0", verticalAlign: "top" },
  button: {
    backgroundColor: BRAND,
    color: "#FFFFFF",
    borderRadius: "6px",
    padding: "12px 20px",
    fontSize: "15px",
    fontWeight: 600,
    textDecoration: "none",
  },
  note: { fontSize: "13px", lineHeight: "20px", color: "#4B5563", margin: "0 0 12px" },
  footer: { fontSize: "12px", lineHeight: "18px", color: "#6B7280", margin: "0 0 4px" },
} as const;

export function BookingEmail(props: BookingEmailProps) {
  return (
    <Html lang="fr-CA">
      <Head />
      <Preview>{props.preview}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Section style={s.band}>
            <Text style={s.brand}>{props.footer.businessName}</Text>
          </Section>
          <Section style={s.content}>
            <Heading as="h1" style={s.heading}>
              {props.heading}
            </Heading>
            {props.paragraphs.map((p) => (
              <Text key={p} style={s.text}>
                {p}
              </Text>
            ))}

            {props.details?.length ? (
              <Section style={s.details}>
                {props.details.map((d) => (
                  <Row key={d.label}>
                    <Column style={s.label}>{d.label}</Column>
                    <Column style={s.value}>{d.value}</Column>
                  </Row>
                ))}
              </Section>
            ) : null}

            {props.note ? <Text style={s.note}>{props.note}</Text> : null}

            {props.action ? (
              <Section style={{ margin: "8px 0 16px" }}>
                <Button href={props.action.href} style={s.button}>
                  {props.action.label}
                </Button>
              </Section>
            ) : null}

            {props.footer.manageUrl ? (
              <Text style={s.text}>
                <Link href={props.footer.manageUrl} style={{ color: BRAND, fontWeight: 600 }}>
                  Gérer ma réservation
                </Link>{" "}
                : voir les détails, télécharger la facture ou annuler.
              </Text>
            ) : null}

            <Hr style={{ borderColor: "#E5E7EB", margin: "20px 0 12px" }} />
            <Text style={s.footer}>
              {props.footer.businessName}, {siteConfig.city}. Téléphone : {siteConfig.phone}.
              Courriel : {siteConfig.email}.
            </Text>
            {props.footer.rbqNumber ? (
              <Text style={s.footer}>Licence RBQ : {props.footer.rbqNumber}</Text>
            ) : null}
            {props.footer.accountUrl ? (
              <Text style={s.footer}>
                Suivez vos réservations dans votre compte : {props.footer.accountUrl}
              </Text>
            ) : (
              <Text style={s.footer}>Une question ? Répondez simplement à ce courriel.</Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
