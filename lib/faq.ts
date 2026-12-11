import type { PublicSettings } from "@/lib/data/public";
import { formatCents } from "@/lib/format";
import { siteConfig } from "@/lib/site-config";

export type FaqItem = { question: string; answer: string };

/** FAQ construite à partir des règles réelles (paramètres en base) — rien d'inventé. */
export function buildFaq(settings: PublicSettings): FaqItem[] {
  const items: FaqItem[] = [
    {
      question: "Comment le prix est-il calculé ?",
      answer:
        "Vous choisissez la durée (au moins le minimum du service, par tranches de 30 minutes) et le nombre de travailleurs. Le prix est calculé immédiatement à partir du taux horaire : c'est un prix fixe.",
    },
    {
      question: "Quand dois-je payer ?",
      answer:
        "Le prix complet est payé par carte au moment de réserver, sur la page sécurisée de Stripe. Il n'y a rien d'autre à payer à la fin du travail.",
    },
    {
      question: "Dois-je créer un compte ?",
      answer:
        "Non. Votre nom, votre courriel et votre téléphone suffisent. Un compte est facultatif : il permet de retrouver vos réservations.",
    },
    {
      question: "Puis-je annuler ma réservation ?",
      answer: `Oui. Si vous annulez plus de ${settings.cancellationHours} heures avant le rendez-vous, vous êtes remboursé en entier. Après ce délai, des frais d'annulation tardive sont retenus et le reste est remboursé. Si nous ne pouvons pas accepter votre demande, vous êtes remboursé en entier.`,
    },
    {
      question: "Combien de temps à l'avance dois-je réserver ?",
      answer: `Au moins ${settings.minNoticeHours} heures à l'avance, et jusqu'à ${settings.bookingHorizonDays} jours à l'avance.`,
    },
    {
      question: "Quelle région desservez-vous ?",
      answer: `${siteConfig.serviceArea}.${
        settings.travelFeeCents > 0
          ? ` Des frais de déplacement fixes de ${formatCents(settings.travelFeeCents)} s'ajoutent à chaque réservation.`
          : " Aucuns frais de déplacement."
      }`,
    },
    {
      question: "Les taxes sont-elles incluses ?",
      answer: settings.taxesEnabled
        ? "Les tarifs affichés sont avant taxes. La TPS et la TVQ sont ajoutées et incluses dans le prix payé et indiquées séparément sur le reçu."
        : "Aucune taxe n'est ajoutée : nous sommes un petit fournisseur non inscrit aux fichiers de la TPS et de la TVQ.",
    },
  ];
  return items;
}
