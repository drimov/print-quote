// Display label of each domain value (with its badge variant when shown as a badge)
// and of each business error tag. Any other text is written in its component.
export const labels = {
  // Quote statuses, always shown as a badge whose variant has the same name.
  status: {
    draft: { label: "Brouillon", variant: "draft" },
    sent: { label: "Envoyé", variant: "sent" },
    accepted: { label: "Accepté", variant: "accepted" },
    declined: { label: "Refusé", variant: "declined" },
    cancelled: { label: "Annulé", variant: "cancelled" }
  },
  // What a new quote is for.
  quoteKind: {
    product: "Un produit du catalogue",
    oneOffPart: "Une pièce ponctuelle"
  },
  // Outcome of a print, chosen in the print dialog.
  printOutcome: { succeeded: "Réussie", failed: "Ratée" },
  // Business error tags, translated for the user.
  errors: {
    MissingLifetime:
      "La durée de vie de l'imprimante est nulle : renseignez-la pour calculer l'amortissement.",
    MissingWearPartLifetime:
      "Une pièce d'usure n'a pas de durée de vie : renseignez-la pour calculer l'usure horaire."
  },
  // Shown as a badge and as a toast in the design-system demo page.
  success: "Succès"
} as const
