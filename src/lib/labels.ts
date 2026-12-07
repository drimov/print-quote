// Every text the user reads, error labels included (one per business error tag).
export const labels = {
  notFound: {
    title: "Page introuvable",
    description: "L’adresse demandée n’existe pas ou a été déplacée.",
    backHome: "Retour à l’accueil"
  },
  // Dev-only design system page.
  designSystem: {
    light: "Clair",
    dark: "Sombre",
    colors: "Couleurs",
    radii: "Rayons",
    typography: "Typographie",
    patterns: "Motifs",
    cornerCutDescription: "Panneau à coins coupés, comme le châssis.",
    profitability: "Rentabilité",
    profitabilityDescription: "Devis D-2026-041, 12 pièces",
    netProfit: "Bénéfice net",
    totalCost: "Coût total",
    contributions: "Cotisations, 21,2 %",
    paymentFees: "Frais de paiement",
    draft: "Brouillon",
    sent: "Envoyé",
    accepted: "Accepté",
    declined: "Refusé",
    success: "Succès",
    error: "Erreur",
    inputAndLabel: "Input et Label",
    invalid: "Invalide",
    disabled: "Désactivé",
    quoteTitle: "Devis D-2026-041",
    quoteDescription: "Atelier Morel, 12 pièces en PETG",
    priceExcludingTax: "Prix HT",
    markAccepted: "Marquer comme accepté",
    exportPdf: "Exporter en PDF",
    message: "Message",
    value: "Valeur"
  }
} as const
