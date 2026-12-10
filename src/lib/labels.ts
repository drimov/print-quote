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
  // The labor steps of a line, in their order.
  laborStep: {
    design: "Design et réparation",
    slicer: "Préparation dans le slicer",
    launch: "Lancement",
    removal: "Retrait et supports",
    finishing: "Finition",
    quality: "Contrôle qualité"
  },
  // How often a labor step counts.
  laborUnit: {
    batch: "Une fois par lot",
    plate: "À chaque plateau",
    piece: "À chaque pièce"
  },
  // The items of a line's cost price, in their order.
  costItem: {
    filament: "Filament",
    electricity: "Électricité",
    machineWear: "Usure machine",
    failures: "Échecs",
    consumables: "Consommables",
    fixedCosts: "Frais fixes",
    labor: "Main-d’œuvre",
    otherCosts: "Autres coûts"
  },
  // Outcome of a print, chosen in the print dialog.
  printOutcome: { succeeded: "Réussie", failed: "Ratée" },
  // Business error tags, translated for the user.
  errors: {
    MissingLifetime:
      "La durée de vie de l'imprimante est nulle : renseignez-la pour calculer l'amortissement.",
    MissingWearPartLifetime:
      "Une pièce d'usure n'a pas de durée de vie : renseignez-la pour calculer l'usure horaire.",
    MissingSpoolPrice:
      "Cette bobine n'a pas de prix au kg : renseignez son poids net pour calculer le filament.",
    MissingPrinterRate:
      "Cette imprimante n'a pas de taux horaire : renseignez les durées de vie de l'imprimante et de ses pièces d'usure.",
    ArchivedSpool:
      "Cette bobine est archivée : choisissez une bobine en service.",
    ArchivedPrinter:
      "Cette imprimante est archivée : choisissez une imprimante en service.",
    GcodeTooLarge:
      "Ce fichier dépasse 50 Mo : importez un G-code de 50 Mo au plus.",
    QuoteNotDraft: "Ce devis n’est plus un brouillon : il ne se modifie plus.",
    DraftExpired:
      "Ce brouillon a dépassé sa date de validité : allongez sa validité, puis envoyez-le.",
    QuoteNotSent: "Ce devis n’est plus envoyé : rechargez la page.",
    MailNotSent:
      "L’email n’est pas parti : le devis reste en brouillon. Vérifiez la connexion au serveur d’envoi, puis réessayez.",
    MissingSenderEmail:
      "Aucune adresse d’envoi : renseignez l’email d’envoi dans les réglages (En-tête du devis PDF).",
    QuoteNotAccepted:
      "Ce devis n’est pas accepté : ses impressions ne s’enregistrent pas.",
    LogoTooLarge:
      "Ce fichier dépasse 1 Mo : choisissez un logo de 1 Mo au plus.",
    UnsupportedLogo:
      "Ce fichier n’est ni un PNG ni un JPEG : choisissez un logo PNG ou JPEG.",
    UnreadableGcode:
      "Ce fichier n’est pas un G-code d’OrcaSlicer lisible : exportez-le à nouveau depuis OrcaSlicer."
  },
  // Support types of OrcaSlicer (support_type), shown after « Oui, ».
  supportType: {
    "normal(auto)": "normaux (auto)",
    "normal(manual)": "normaux (manuels)",
    "tree(auto)": "arborescents (auto)",
    "tree(manual)": "arborescents (manuels)"
  },
  // Shown as a badge and as a toast in the design-system demo page.
  success: "Succès"
} as const
