/**
 * Contenu rédactionnel des pages services (ce qui est inclus, exemples de travaux).
 * Les tarifs, eux, viennent TOUJOURS de la base (table services).
 * ⚠️ À relire par le propriétaire : ne rien promettre qui ne soit pas offert (MANUEL §13).
 */
export type ServiceContent = {
  /** Titre SEO local, ex. « Déménagement à Trois-Rivières ». */
  seoTitle: string;
  intro: string;
  included: string[];
  examples: string[];
};

export const serviceContent: Record<string, ServiceContent> = {
  demenagement: {
    seoTitle: "Déménagement à Trois-Rivières",
    intro:
      "Un camion et deux déménageurs pour transporter vos biens d'une adresse à l'autre, à Trois-Rivières et dans les environs.",
    included: [
      "Un camion et deux déménageurs",
      "Chargement, transport et déchargement",
      "Déménageurs supplémentaires au besoin",
    ],
    examples: [
      "Appartement ou maison",
      "Déplacement de quelques gros meubles",
      "Transport vers un entrepôt",
    ],
  },
  manutention: {
    seoTitle: "Manutention à Trois-Rivières",
    intro:
      "Un travailleur pour charger, décharger ou déplacer des objets lourds sur place, sans transport.",
    included: ["Un travailleur", "Travailleurs supplémentaires au besoin"],
    examples: [
      "Charger ou décharger un camion de location",
      "Monter des meubles à l'étage",
      "Vider un garage ou un sous-sol",
    ],
  },
  nettoyage: {
    seoTitle: "Nettoyage résidentiel à Trois-Rivières",
    intro: "Un travailleur pour le nettoyage résidentiel, avant ou après un déménagement.",
    included: ["Un travailleur", "Travailleurs supplémentaires au besoin"],
    examples: ["Nettoyage de fin de bail", "Grand ménage", "Nettoyage avant un emménagement"],
  },
  plomberie: {
    seoTitle: "Plombier à Trois-Rivières",
    intro: "Un plombier pour les réparations et petits travaux de plomberie résidentielle.",
    included: ["Un plombier", "Travaux réalisés sous la licence RBQ de l'entreprise"],
    examples: ["Fuite sous un évier", "Remplacement d'un robinet", "Toilette qui coule"],
  },
};

export function getServiceContent(slug: string): ServiceContent | null {
  return serviceContent[slug] ?? null;
}
