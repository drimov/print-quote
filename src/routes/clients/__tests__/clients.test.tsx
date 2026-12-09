import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  fakeClientRows,
  resetClientsFake
} from "@/data/clients.repository.fake"
import { ClientDetailScreen } from "@/routes/clients/-components/client-detail-screen"
import { clientDetailsFixture } from "@/routes/clients/-components/client-detail.fixtures"
import { ClientsScreen } from "@/routes/clients/-components/clients-screen"
import { archivedClientsFixture } from "@/routes/clients/-components/clients.fixtures"
import {
  addClient,
  listClients,
  type NewClient
} from "@/services/clients.service"

vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const boutique: NewClient = {
  company: "Boutique Tactical Lyon",
  contactLastName: "Benali",
  contactFirstName: "Karim",
  email: "commandes@tactical-lyon.fr",
  address: "14 rue Paul-Bert, 69003 Lyon"
}

const save = vi.fn((input: NewClient) => run(addClient(input)))

async function renderClients() {
  const clients = await run(listClients)
  return renderScreen(
    <ClientsScreen
      clients={clients}
      archived={archivedClientsFixture}
      addClient={save}
    />
  )
}

beforeEach(() => {
  resetClientsFake()
  save.mockClear()
  vi.spyOn(toast, "success").mockClear()
})
afterEach(cleanup)

async function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un client" }))
  return within(await screen.findByRole("dialog", { name: "Nouveau client" }))
}

function fill(form: ReturnType<typeof within>, values: [string, string][]) {
  for (const [label, value] of values)
    fireEvent.change(form.getByLabelText(label), { target: { value } })
}

describe("ClientsScreen", () => {
  it("lists each client with a link to its record, its email and revenue", async () => {
    await run(addClient(boutique))
    await renderClients()

    expect(screen.getByRole("heading", { name: "Clients" })).toBeTruthy()
    const link = screen.getByRole("link", { name: /Boutique Tactical Lyon/ })
    expect(link.getAttribute("href")).toBe("/clients/1")
    expect(screen.getByText("commandes@tactical-lyon.fr")).toBeTruthy()
    expect(screen.getByText("0,00 €")).toBeTruthy()
  })

  it("opens the archives and the new client form", async () => {
    await renderClients()

    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("Garage Moreau")).toBeTruthy()
    const form = await openForm()
    expect(
      form.getByText("Société ou nom du contact : au moins l’un des deux.")
    ).toBeTruthy()
  })

  it("invites to add a client when there is none", async () => {
    await renderClients()

    expect(
      screen.getByText(
        "Aucun client. Un client se crée aussi depuis un nouveau devis."
      )
    ).toBeTruthy()
    expect(
      screen.getByRole("button", { name: "Ajouter un client" })
    ).toBeTruthy()
  })

  it("adds a client with a contact name and an email, then confirms", async () => {
    await renderClients()

    const form = await openForm()
    fill(form, [
      ["Nom du contact", "  Rey "],
      ["Prénom du contact", "Thomas"],
      ["Email", "thomas.rey@exemple.fr"]
    ])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Client ajouté.")
    )
    expect(fakeClientRows()).toEqual([
      {
        id: 1,
        company: null,
        contactLastName: "Rey",
        contactFirstName: "Thomas",
        email: "thomas.rey@exemple.fr",
        address: null
      }
    ])
  })

  it("keeps the form open while the client is being saved", async () => {
    let finish: (id: number) => void = () => {}
    save.mockImplementationOnce(
      () => new Promise<number>((resolve) => (finish = resolve))
    )
    await renderClients()

    const form = await openForm()
    fill(form, [
      ["Société", "Garage Moreau"],
      ["Email", "a@b.fr"]
    ])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))
    await vi.waitFor(() => expect(save).toHaveBeenCalled())

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    fireEvent.click(form.getByRole("button", { name: "Annuler" }))
    expect(
      screen.queryByRole("dialog", { name: "Nouveau client" })
    ).toBeTruthy()

    finish(1)
    await vi.waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Nouveau client" })
      ).toBeNull()
    )
  })

  it("refuses a client with neither a company nor a contact name", async () => {
    await renderClients()

    const form = await openForm()
    fill(form, [
      ["Prénom du contact", "Thomas"],
      ["Email", "thomas.rey@exemple.fr"]
    ])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    expect(
      await form.findByText("Renseignez la société ou le nom du contact.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses an email in the wrong format", async () => {
    await renderClients()

    const form = await openForm()
    fill(form, [
      ["Société", "Garage Moreau"],
      ["Email", "garage@"]
    ])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    expect(
      await form.findByText("Email invalide, par exemple contact@exemple.fr.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a contact name of one character", async () => {
    await renderClients()

    const form = await openForm()
    fill(form, [
      ["Nom du contact", "R"],
      ["Email", "r@exemple.fr"]
    ])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    expect(
      await form.findByText("Le nom du contact fait de 2 à 20 caractères.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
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
