/**
 * Informations de l'entreprise (MANUEL §0).
 * Valeurs statiques utilisées par le site public. Les valeurs modifiables par l'admin
 * (taxes, RBQ, plomberie, frais de déplacement…) vivront dans la table `settings` (phase 2).
 * Voir DECISIONS.md pour les valeurs par défaut retenues.
 */
export const siteConfig = {
  name: "Coup de Main Mauricie",
  shortName: "Coup de Main",
  tagline: "Déménagement, manutention, nettoyage et plomberie à l'heure",
  phone: "438-899-3164",
  phoneHref: "tel:+14388993164",
  email: "info@coupdemainmauricie.ca",
  domain: "coupdemainmauricie.ca",
  city: "Trois-Rivières",
  region: "Mauricie",
  serviceArea: "Trois-Rivières et environs (rayon de 50 km)",
  timeZone: "America/Toronto",
  brandColor: "#1E40AF",
  locale: "fr-CA",
} as const;

/** Navigation principale (en-tête et pied de page). */
export const mainNav = [
  { href: "/#services", label: "Services" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/a-propos", label: "À propos" },
  { href: "/contact", label: "Contact" },
] as const;
