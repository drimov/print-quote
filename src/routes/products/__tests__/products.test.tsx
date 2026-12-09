import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { ProductsScreen } from "@/routes/products/-components/products-screen"
import {
  emptyProductsFixture,
  productsFixture
} from "@/routes/products/-components/products.fixtures"

afterEach(cleanup)

describe("ProductsScreen", () => {
  it("shows each product with its material, printer, settings, margin and unit price", async () => {
    await renderScreen(<ProductsScreen {...productsFixture} />)

    expect(screen.getByRole("heading", { name: "Produits" })).toBeTruthy()
    expect(
      screen.getByRole("heading", { name: "Canon court classique" })
    ).toBeTruthy()
    expect(
      screen.getByText("ABS Artillery turquoise, 16,65 g par pièce")
    ).toBeTruthy()
    expect(
      screen.getByText("Voron 2.4 350, plateau de 3 h 12 pour 2 pièce(s)")
    ).toBeTruthy()
    expect(
      screen.getByText("Réglages d’impression : 0,20 mm · 25 % · 4 parois")
    ).toBeTruthy()
    expect(
      screen.getByText("Réglages d’impression : 0,16 mm · 40 % · 5 parois")
    ).toBeTruthy()
    expect(screen.getByText("89 %")).toBeTruthy()
    expect(screen.getByText("340,21 €")).toBeTruthy()
    expect(screen.getAllByRole("button", { name: "Archiver" })).toHaveLength(4)
  })

  it("opens and closes the archives", async () => {
    await renderScreen(<ProductsScreen {...productsFixture} />)

    expect(screen.queryByText("Porte-clés logo")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("Porte-clés logo")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Restaurer" })).toBeTruthy()
    fireEvent.click(
      screen.getByRole("button", { name: "Masquer les archives" })
    )
    expect(screen.queryByText("Porte-clés logo")).toBeNull()
  })

  it("opens the new product form", async () => {
    await renderScreen(<ProductsScreen {...productsFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Ajouter un produit" }))
    expect(await screen.findByText("Nouveau produit")).toBeTruthy()
    expect(screen.getByLabelText("G-code du plateau")).toBeTruthy()
    expect(screen.getByLabelText("Finition (par pièce), minutes")).toBeTruthy()
  })

  it("shows the empty state", async () => {
    await renderScreen(<ProductsScreen {...emptyProductsFixture} />)

    expect(screen.getByText(/Aucun produit\./)).toBeTruthy()
  })
})
