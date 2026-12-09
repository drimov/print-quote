import type { FormFieldData } from "@/routes/-components/form-dialog"

export type SettingGroup = {
  title: string
  // Labels above the fields (the PDF header) instead of on their left.
  stacked: boolean
  fields: FormFieldData[]
  note: string | null
  legalNotice: string | null
}

export type SettingsData = {
  intro: string
  groups: SettingGroup[]
  printTimeNote: string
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
    group(
      "Frais fixes de l’atelier, par mois",
      [
        field("s-f1", "Loyer, part de l’atelier", "150,00 €"),
        field("s-f2", "Taxe foncière, part", "30,00 €"),
        field("s-f3", "Charges", "25,00 €"),
        field("s-f4", "Assurances", "25,00 €"),
        field("s-f5", "Logiciels", "15,00 €"),
        field("s-f6", "Internet et téléphone", "20,00 €"),
        field("s-f7", "Équipement amorti", "15,50 €"),
        field("s-hours", "Heures d’impression par mois", "200 h")
      ],
      {
        note: "Soit 1,40 € ajoutés par heure d’impression (280,50 € ÷ 200 h)."
      }
    ),
    group("Main-d’œuvre, taux horaire par étape", [
      field("s-l1", "Design et réparation (par lot)", "30 €/h"),
      field("s-l2", "Préparation dans le slicer (par lot)", "30 €/h"),
      field("s-l3", "Lancement (par plateau)", "30 €/h"),
      field("s-l4", "Retrait et supports (par pièce)", "30 €/h"),
      field("s-l5", "Finition (par pièce)", "30 €/h"),
      field("s-l6", "Contrôle qualité (par pièce)", "60 €/h")
    ]),
    group("Électricité et consommables", [
      field("s-kwh", "Prix du kWh", "0,1948 €"),
      field("s-cons", "Consommables (colle, alcool…) par heure", "0,10 €")
    ]),
    group("Impressions ratées, par matériau", [
      field("s-e1", "PLA", "3 %"),
      field("s-e2", "PETG", "5 %"),
      field("s-e3", "ABS et ASA", "8 %"),
      field("s-e4", "TPU", "10 %")
    ]),
    group("Usure de la buse, selon le filament", [
      field("s-w1", "PLA, PETG, ABS, ASA (normale)", "× 1"),
      field("s-w2", "TPU", "× 1,2"),
      field("s-w3", "PLA-CF, PETG-CF (abrasif)", "× 5"),
      field("s-w4", "Phosphorescent", "× 4")
    ]),
    group("Devise et fuseau horaire", [
      field("s-cur", "Devise", "Euro (€)"),
      field("s-tz", "Fuseau horaire", "Europe/Paris")
    ]),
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
  ],
  printTimeNote:
    "Arrondi à l’heure supérieure, chaque plateau compte en heures pleines."
}
