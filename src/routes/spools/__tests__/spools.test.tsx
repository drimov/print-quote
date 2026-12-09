import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import {
  emptySpoolsFixture,
  spoolsFixture
} from "@/routes/spools/-components/spools.fixtures"

afterEach(cleanup)

describe("SpoolsScreen", () => {
  it("shows each spool with its remaining weight and price", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    expect(screen.getByRole("heading", { name: "Bobines" })).toBeTruthy()
    expect(screen.getByText("ABS Artillery turquoise")).toBeTruthy()
    expect(screen.queryByText(/Étagère/)).toBeNull()
    expect(screen.getByText("642 g restants")).toBeTruthy()
    expect(screen.getAllByText("sur 1 000 g")).toHaveLength(6)
    expect(screen.getByText("18,90 € le kg, alerte sous 150 g")).toBeTruthy()
    expect(screen.getAllByRole("button", { name: "Peser" })).toHaveLength(6)
  })

  it("opens the archives", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("PLA Sunlu rouge")).toBeTruthy()
  })

  it("opens the new spool form: material, brand, weight, price, threshold, then the color", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Ajouter une bobine" }))
    expect(await screen.findByText("Nouvelle bobine")).toBeTruthy()
    const dialog = within(screen.getByRole("dialog"))
    expect(dialog.getAllByRole("textbox").map((input) => input.id)).toEqual([
      "f-mat",
      "f-brand",
      "f-net",
      "f-price",
      "f-th"
    ])
    expect(
      (dialog.getByLabelText("Matériau") as HTMLInputElement).placeholder
    ).toBe("PETG")
    expect(
      (dialog.getByLabelText("Poids de filament") as HTMLInputElement).value
    ).toBe("1 000 g")
    expect(
      (dialog.getByLabelText("Seuil d’alerte") as HTMLInputElement).value
    ).toBe("150 g")
    for (const gone of [/Emplacement/, /Diamètre/, /Fournisseur/, /Date d/]) {
      expect(dialog.queryByLabelText(gone)).toBeNull()
    }
    expect(dialog.getByText("Choisie : Orange")).toBeTruthy()
    expect(dialog.queryByLabelText("Nom de la couleur")).toBeNull()
    fireEvent.click(dialog.getByRole("button", { name: "Bleu" }))
    expect(dialog.getByText("Choisie : Bleu")).toBeTruthy()
  })

  it("asks a color name for a color out of the palette", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Ajouter une bobine" }))
    await screen.findByText("Nouvelle bobine")
    fireEvent.change(screen.getByLabelText("Choisir une autre couleur"), {
      target: { value: "#7b4fd6" }
    })
    const colorName = screen.getByLabelText(
      "Nom de la couleur"
    ) as HTMLInputElement
    expect(colorName.placeholder).toBe("noir galaxie")
    expect(screen.queryByText(/Choisie :/)).toBeNull()
  })

  it("opens the edit form filled with the spool", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getAllByRole("button", { name: "Modifier" })[1]!)
    expect(
      await screen.findByText("Modifier : ABS Artillery turquoise")
    ).toBeTruthy()
    expect(screen.getByText("Choisie : Turquoise")).toBeTruthy()
    expect((screen.getByLabelText("Matériau") as HTMLInputElement).value).toBe(
      "ABS"
    )
    expect((screen.getByLabelText("Marque") as HTMLInputElement).value).toBe(
      "Artillery"
    )
    expect(
      (screen.getByLabelText("Prix d’achat") as HTMLInputElement).value
    ).toBe("18,90 €")
  })

  it("keeps the color name of a spool out of the palette", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getAllByRole("button", { name: "Modifier" })[0]!)
    expect(
      await screen.findByText("Modifier : ASA Polymaker noir")
    ).toBeTruthy()
    expect(
      (screen.getByLabelText("Nom de la couleur") as HTMLInputElement).value
    ).toBe("noir")
  })

  it("opens the weighing form", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getAllByRole("button", { name: "Peser" })[0]!)
    expect(await screen.findByText("Peser une bobine")).toBeTruthy()
    expect(screen.getByLabelText("Poids pesé (bobine comprise)")).toBeTruthy()
    const empty = screen.getByLabelText(
      "Poids de la bobine vide"
    ) as HTMLInputElement
    expect(empty.value).toBe("210 g")
    expect(empty.readOnly).toBe(false)
  })

  it("shows the empty state", async () => {
    await renderScreen(<SpoolsScreen {...emptySpoolsFixture} />)

    expect(screen.getByText(/Aucune bobine\./)).toBeTruthy()
  })
})
