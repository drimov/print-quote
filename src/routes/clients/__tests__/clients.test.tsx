import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { ClientDetailScreen } from "@/routes/clients/-components/client-detail-screen"
import { clientDetailsFixture } from "@/routes/clients/-components/client-detail.fixtures"
import { ClientsScreen } from "@/routes/clients/-components/clients-screen"
import {
  clientsFixture,
  emptyClientsFixture
} from "@/routes/clients/-components/clients.fixtures"

afterEach(cleanup)

describe("ClientsScreen", () => {
  it("lists each client with a link to its record, its email and revenue", async () => {
    await renderScreen(<ClientsScreen {...clientsFixture} />)

    expect(screen.getByRole("heading", { name: "Clients" })).toBeTruthy()
    const link = screen.getByRole("link", { name: /Boutique Tactical Lyon/ })
    expect(link.getAttribute("href")).toBe("/clients/c1")
    expect(screen.getByText("commandes@tactical-lyon.fr")).toBeTruthy()
    expect(screen.getByText("1 398,66 €")).toBeTruthy()
  })

  it("opens the archives and the new client form", async () => {
    await renderScreen(<ClientsScreen {...clientsFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("Garage Moreau")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un client" }))
    expect(await screen.findByText("Nouveau client")).toBeTruthy()
    expect(
      screen.getByText("Société ou nom du contact : au moins l’un des deux.")
    ).toBeTruthy()
  })

  it("shows the empty state", async () => {
    await renderScreen(<ClientsScreen {...emptyClientsFixture} />)

    expect(screen.getByText(/Aucun client\./)).toBeTruthy()
  })
})

describe("ClientDetailScreen", () => {
  it("shows the contact and the client's quotes with their status", async () => {
    await renderScreen(<ClientDetailScreen client={clientDetailsFixture.c2!} />)

    expect(
      screen.getByRole("heading", { name: "Airsoft Club des Monts d’Or" })
    ).toBeTruthy()
    expect(
      screen.getByRole("link", { name: "Clients" }).getAttribute("href")
    ).toBe("/clients")
    expect(screen.getByText("Julien Faure")).toBeTruthy()
    expect(screen.getByText("bureau@acmo-airsoft.fr")).toBeTruthy()
    expect(screen.getByText("D-20261201-01")).toBeTruthy()
    expect(screen.getByText("Canons courts pour le club")).toBeTruthy()
    expect(screen.getByText("520,07 €")).toBeTruthy()
    expect(screen.getByText("Envoyé")).toBeTruthy()
    expect(screen.getByText("Annulé")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Archiver" })).toBeTruthy()
  })
})
