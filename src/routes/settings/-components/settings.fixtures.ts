import type { FormFieldData } from "@/routes/-components/form-dialog"

// A setting picked in a list.
export type SettingSelect = {
  id: string
  label: string
  value: string
  options: string[]
}

export type SettingGroup = {
  title: string
  // Labels above the fields (the PDF header) instead of on their left.
  stacked: boolean
  fields: FormFieldData[]
  selects: SettingSelect[]
  note: string | null
  legalNotice: string | null
}

export type SettingsData = {
  intro: string
  groups: SettingGroup[]
}

const field = (id: string, label: string, value: string): FormFieldData => ({
  id,
  label,
  value
})

const group = (
  title: string,
  fields: FormFieldData[],
  extra: Partial<Omit<SettingGroup, "title" | "fields">> = {}
): SettingGroup => ({
  title,
  fields,
  stacked: false,
  selects: [],
  note: null,
  legalNotice: null,
  ...extra
})

export const settingsFixture: SettingsData = {
  intro:
    "Un réglage enregistré s’applique aux nouveaux devis, et un brouillon peut être recalculé. Un devis envoyé, accepté, refusé ou annulé garde ses prix.",
  groups: [
    group(
      "En-tête du devis PDF",
      [
        field("s-name", "Nom", "[Nom de votre atelier]"),
        field("s-addr", "Adresse", "[Adresse]"),
        field("s-siret", "SIRET", "[000 000 000 00000]"),
        field("s-mail", "Email d’envoi", "[email]"),
        field("s-tel", "Téléphone", "[téléphone]"),
        field("s-logo", "Logo", "[logo.png]")
      ],
      { stacked: true }
    ),
    group("Devise et fuseau horaire", [], {
      selects: [
        {
          id: "s-cur",
          label: "Devise",
          value: "Euro (€)",
          options: [
            "Euro (€)",
            "Franc suisse (CHF)",
            "Dollar canadien (CA$)",
            "Dollar américain ($)",
            "Livre sterling (£)"
          ]
        },
        {
          id: "s-tz",
          label: "Fuseau horaire",
          value: "Europe/Paris",
          options: [
            "Europe/Paris",
            "Europe/Brussels",
            "Europe/Zurich",
            "Europe/Luxembourg",
            "America/Montreal",
            "Indian/Reunion",
            "America/Guadeloupe"
          ]
        }
      ]
    }),
    group(
      "Par défaut sur un nouveau devis",
      [
        field("s-min", "Prix minimum", "15,00 €"),
        field("s-dep", "Acompte", "30 %"),
        field("s-valid", "Validité", "30 jours"),
        field("s-delay", "Délai de réalisation", "10 jours ouvrés")
      ],
      {
        legalNotice:
          "Devis valable 30 jours à compter de sa date d’émission. Acompte de 30 % à la commande, solde à la livraison. [Statut de votre entreprise, numéro RCS ou RM, et toute mention imposée par votre activité.]"
      }
    )
  ]
}
