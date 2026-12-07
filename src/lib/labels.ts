// Every text the user reads, error labels included (one per business error tag).
export const labels = {
  status: {
    draft: "Brouillon",
    sent: "Envoyé",
    accepted: "Accepté",
    declined: "Refusé",
    success: "Succès"
  },
  cost: {
    total: "Coût total",
    contributions: "Cotisations, 21,2 %",
    paymentFees: "Frais de paiement",
    netProfit: "Bénéfice net"
  }
} as const
