import { describe, expect, it } from "vite-plus/test"

import { badgeVariants } from "@/components/ui/badge"
import { labels } from "@/lib/labels"

describe("labels", () => {
  it("carries the badge variant with each status label", () => {
    for (const [name, status] of Object.entries(labels.status)) {
      expect(status.variant).toBe(name)
      expect(status.label.length).toBeGreaterThan(0)
      expect(() => badgeVariants({ variant: status.variant })).not.toThrow()
    }
  })

  it("has a label for each error of a G-code import", () => {
    const errors: Record<string, string> = labels.errors
    expect(errors["GcodeTooLarge"]).toBe(
      "Ce fichier dépasse 50 Mo : importez un G-code de 50 Mo au plus."
    )
    expect(errors["UnreadableGcode"]).toBe(
      "Ce fichier n’est pas un G-code d’OrcaSlicer lisible : exportez-le à nouveau depuis OrcaSlicer."
    )
  })

  it("has a label for each error of sending a quote", () => {
    const errors: Record<string, string> = labels.errors
    expect(errors["MailNotSent"]).toBe(
      "L’email n’est pas parti : le devis reste en brouillon. Vérifiez la connexion au serveur d’envoi, puis réessayez."
    )
    expect(errors["MissingSenderEmail"]).toBe(
      "Aucune adresse d’envoi : renseignez l’email d’envoi dans les réglages (En-tête du devis PDF)."
    )
  })

  it("has a label for the error of a quote no longer waiting for an answer", () => {
    const errors: Record<string, string> = labels.errors
    expect(errors["QuoteNotSent"]).toBe(
      "Ce devis n’est plus en attente de réponse : il ne se marque plus accepté ni refusé."
    )
  })

  it("has a label for each support type of OrcaSlicer", () => {
    const supportTypes: Record<string, string> = labels.supportType
    expect(supportTypes).toEqual({
      "normal(auto)": "normaux (auto)",
      "normal(manual)": "normaux (manuels)",
      "tree(auto)": "arborescents (auto)",
      "tree(manual)": "arborescents (manuels)"
    })
  })

  it("has a single success label shared by badge and toast", () => {
    expect(labels.success).toBe("Succès")
  })

  it("names each labor step, its unit and each item of a cost price", () => {
    expect(Object.values(labels.laborStep)).toEqual([
      "Design et réparation",
      "Préparation dans le slicer",
      "Lancement",
      "Retrait et supports",
      "Finition",
      "Contrôle qualité"
    ])
    expect(labels.laborUnit).toEqual({
      batch: "Une fois par lot",
      plate: "À chaque plateau",
      piece: "À chaque pièce"
    })
    expect(Object.values(labels.costItem)).toEqual([
      "Filament",
      "Électricité",
      "Usure machine",
      "Échecs",
      "Consommables",
      "Frais fixes",
      "Main-d’œuvre",
      "Autres coûts"
    ])
  })
})
