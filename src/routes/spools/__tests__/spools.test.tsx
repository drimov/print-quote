import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import {
  emptySpoolsFixture,
  spoolsFixture
} from "@/routes/spools/-components/spools.fixtures"

afterEach(cleanup)

describe("SpoolsScreen", () => {
  it("shows each spool with its location, remaining weight and price", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    expect(screen.getByRole("heading", { name: "Bobines" })).toBeTruthy()
    expect(screen.getByText("ABS Artillery turquoise")).toBeTruthy()
    expect(screen.getByText("Étagère A1")).toBeTruthy()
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

  it("opens the new spool form with its palette", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Ajouter une bobine" }))
    expect(await screen.findByText("Nouvelle bobine")).toBeTruthy()
    expect(screen.getByText("Choisie : Orange")).toBeTruthy()
    expect(
      (screen.getByLabelText("Matériau") as HTMLInputElement).placeholder
    ).toBe("PETG")
    expect(
      (screen.getByLabelText("Marque") as HTMLInputElement).placeholder
    ).toBe("Prusament")
    expect(
      (screen.getByLabelText("Nom de la couleur") as HTMLInputElement)
        .placeholder
    ).toBe("orange")
    fireEvent.click(screen.getByRole("button", { name: "Bleu" }))
    expect(screen.getByText("Choisie : Bleu")).toBeTruthy()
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
      (screen.getByLabelText("Nom de la couleur") as HTMLInputElement).value
    ).toBe("turquoise")
  })

  it("opens the weighing form", async () => {
    await renderScreen(<SpoolsScreen {...spoolsFixture} />)

    fireEvent.click(screen.getAllByRole("button", { name: "Peser" })[0]!)
    expect(await screen.findByText("Peser une bobine")).toBeTruthy()
    expect(screen.getByLabelText("Poids pesé (bobine comprise)")).toBeTruthy()
  })

  it("shows the empty state", async () => {
    await renderScreen(<SpoolsScreen {...emptySpoolsFixture} />)

    expect(screen.getByText(/Aucune bobine\./)).toBeTruthy()
  })
})
