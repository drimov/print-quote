// Display label of each domain value (with its badge variant when shown as a badge)
// and of each business error tag. Any other text is written in its component.
export const labels = {
  // Quote statuses, always shown as a badge whose variant has the same name.
  status: {
    draft: "Brouillon",
    sent: "Envoyé",
    accepted: "Accepté",
    declined: "Refusé"
  }
} as const
