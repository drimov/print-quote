import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import {
  emptyPrintersFixture,
  printersFixture
} from "@/routes/printers/-components/printers.fixtures"

afterEach(cleanup)

describe("PrintersScreen", () => {
  it("shows each printer with its fields, alert, wear parts and hourly cost", async () => {
    await renderScreen(<PrintersScreen {...printersFixture} />)

    expect(screen.getByRole("heading", { name: "Imprimantes" })).toBeTruthy()
    expect(screen.getByRole("heading", { name: "Voron 2.4 350" })).toBeTruthy()
    expect(
      (screen.getAllByLabelText("Prix d’achat")[0] as HTMLInputElement).value
    ).toBe("1 650 €")
    expect(
      screen.getByText("Buse à changer dans environ 25 h (455 h sur 480 h).")
    ).toBeTruthy()
    expect(screen.getByText("455 / 480 h")).toBeTruthy()
    expect(screen.getByText("1 840 / 3 000 h")).toBeTruthy()
    expect(
      screen.getAllByRole("button", { name: "Modifier Buse" })
    ).toHaveLength(2)
    expect(
      screen.getAllByRole("button", { name: "Noter le remplacement de Hotend" })
    ).toHaveLength(1)
    expect(screen.getByText("0,28 €/h")).toBeTruthy()
    expect(
      screen.getByText(/amortissement 0,19 €\/h \+ usure 0,09 €\/h/)
    ).toBeTruthy()
  })

  it("opens the wear part form filled with the part", async () => {
    await renderScreen(<PrintersScreen {...printersFixture} />)

    fireEvent.click(
      screen.getAllByRole("button", { name: "Modifier Buse" })[0]!
    )
    expect(await screen.findByText("Modifier : Buse")).toBeTruthy()
    expect(
      (screen.getByLabelText("Heures déjà faites") as HTMLInputElement).value
    ).toBe("455 h")
  })

  it("opens the replacement form", async () => {
    await renderScreen(<PrintersScreen {...printersFixture} />)

    fireEvent.click(
      screen.getAllByRole("button", {
        name: "Noter le remplacement de Buse"
      })[0]!
    )
    expect(await screen.findByText("Remplacement : Buse")).toBeTruthy()
    expect((screen.getByLabelText("Date") as HTMLInputElement).value).toBe(
      "9 déc. 2026"
    )
  })

  it("opens the archives and the new printer form", async () => {
    await renderScreen(<PrintersScreen {...printersFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("Ender 3 V2")).toBeTruthy()
    fireEvent.click(
      screen.getByRole("button", { name: "Ajouter une imprimante" })
    )
    expect(await screen.findByText("Nouvelle imprimante")).toBeTruthy()
  })

  it("shows the empty state", async () => {
    await renderScreen(<PrintersScreen {...emptyPrintersFixture} />)

    expect(screen.getByText(/Aucune imprimante\./)).toBeTruthy()
  })
})
