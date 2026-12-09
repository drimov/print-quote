import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  fakeClientRows,
  resetClientsFake
} from "@/data/clients.repository.fake"
import {
  addQuote,
  markQuoteDecided,
  markQuoteSent,
  resetQuotesFake
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import { CurrencyProvider } from "@/routes/-components/currency"
import { ClientDetailScreen } from "@/routes/clients/-components/client-detail-screen"
import { ClientsScreen } from "@/routes/clients/-components/clients-screen"
import {
  clientQuote,
  clientQuoteLine
} from "@/services/__tests__/quotes-list-fixtures"
import {
  addClient,
  archiveClient,
  getClient,
  listArchivedClients,
  listClients,
  restoreClient,
  updateClient,
  type NewClient
} from "@/services/clients.service"
import {
  listClientQuotes,
  listClientsWithRevenue,
  listQuotes
} from "@/services/quotes.service"

vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)
vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const boutique: NewClient = {
  company: "Boutique Tactical Lyon",
  contactLastName: "Benali",
  contactFirstName: "Karim",
  email: "commandes@tactical-lyon.fr",
  address: "14 rue Paul-Bert, 69003 Lyon"
}

const garage: NewClient = {
  company: "Garage Moreau",
  contactLastName: null,
  contactFirstName: null,
  email: "contact@garage-moreau.fr",
  address: null
}

const save = vi.fn((input: NewClient) => run(addClient(input)))
const restore = vi.fn((id: number) => run(restoreClient(id)))

async function renderClients(currency = "EUR") {
  const clients = await run(listClientsWithRevenue)
  const archived = await run(listArchivedClients)
  return renderScreen(
    <CurrencyProvider currency={currency}>
      <ClientsScreen
        clients={clients}
        archived={archived}
        addClient={save}
        restoreClient={restore}
      />
    </CurrencyProvider>
  )
}

// Archives a client on October 15, 2026.
function archiveOnOctober15(id: number) {
  return run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-10-15T10:00:00Z"))
      yield* archiveClient(id)
    }).pipe(Effect.provide(TestClock.layer()))
  )
}

beforeEach(() => {
  resetClientsFake()
  resetQuotesFake()
  resetSettingsFake()
  save.mockClear()
  restore.mockClear()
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

  it("shows each client's revenue from its accepted quotes", async () => {
    const id = await run(addClient(boutique))
    await run(addClient(garage))
    const decidedAt = new Date("2026-12-09T10:00:00Z")
    await run(addQuote(clientQuote(id, "2026-12-09"), clientQuoteLine()))
    await run(
      markQuoteSent(
        1,
        decidedAt,
        {
          header: {
            companyName: null,
            companyAddress: null,
            companySiret: null,
            senderEmail: null,
            companyPhone: null
          },
          legalNotice: null
        },
        null
      )
    )
    await run(markQuoteDecided(1, "accepted", decidedAt))
    await renderClients()

    const row = (name: RegExp) => within(screen.getByRole("link", { name }))
    expect(row(/Boutique Tactical Lyon/).getByText("20,00 €")).toBeTruthy()
    expect(row(/Garage Moreau/).getByText("0,00 €")).toBeTruthy()
  })

  it("shows the revenue in the currency of the settings", async () => {
    await run(addClient(boutique))
    await renderClients("CHF")

    expect(screen.getByText("0,00 CHF")).toBeTruthy()
    expect(screen.queryByText("0,00 €")).toBeNull()
  })

  it("opens the new client form", async () => {
    await renderClients()

    const form = await openForm()
    expect(
      form.getByText("Société ou nom du contact : au moins l’un des deux.")
    ).toBeTruthy()
  })

  it("lists the archived clients, with their archiving day, out of the list", async () => {
    await run(addClient(boutique))
    await archiveOnOctober15(await run(addClient(garage)))
    await renderClients()

    expect(screen.queryByRole("link", { name: /Garage Moreau/ })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("Garage Moreau")).toBeTruthy()
    expect(screen.getByText("archivé le 15 oct.")).toBeTruthy()
  })

  it("restores an archived client, then confirms", async () => {
    const id = await run(addClient(garage))
    await archiveOnOctober15(id)
    await renderClients()

    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    fireEvent.click(screen.getByRole("button", { name: "Restaurer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Garage Moreau restauré.")
    )
    expect(restore).toHaveBeenCalledWith(id)
    expect((await run(listClients)).map((client) => client.name)).toEqual([
      "Garage Moreau"
    ])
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
        address: null,
        archivedAt: null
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
  const edit = vi.fn((id: number, fields: NewClient) =>
    run(updateClient(id, fields))
  )
  const archive = vi.fn((id: number) => run(archiveClient(id)))

  beforeEach(() => {
    edit.mockClear()
    archive.mockClear()
  })

  async function renderDetail(id: number) {
    const client = await run(getClient(id))
    if (!client) throw new Error(`No client ${id}`)
    const quotes = await run(listClientQuotes(id))
    return renderScreen(
      <ClientDetailScreen
        client={client}
        quotes={quotes}
        updateClient={(fields) => edit(id, fields)}
        archiveClient={() => archive(id)}
        restoreClient={() => restore(id)}
      />
    )
  }

  it("shows the client's contact, email and address", async () => {
    await renderDetail(await run(addClient(boutique)))

    expect(
      screen.getByRole("heading", { name: "Boutique Tactical Lyon" })
    ).toBeTruthy()
    expect(
      screen.getByRole("link", { name: "Clients" }).getAttribute("href")
    ).toBe("/clients")
    expect(screen.getByText("Karim Benali")).toBeTruthy()
    expect(screen.getByText("commandes@tactical-lyon.fr")).toBeTruthy()
    expect(screen.getByText("14 rue Paul-Bert, 69003 Lyon")).toBeTruthy()
  })

  it("shows that the client has no quote yet", async () => {
    await renderDetail(await run(addClient(boutique)))

    expect(
      screen.getByRole("heading", { name: "Devis du client" })
    ).toBeTruthy()
    expect(screen.getByText("Aucun devis pour ce client.")).toBeTruthy()
  })

  it("lists the client's quotes, each opening it, with its subject, total and status", async () => {
    const id = await run(addClient(boutique))
    const other = await run(addClient(garage))
    await run(addQuote(clientQuote(id, "2026-12-09"), clientQuoteLine()))
    await run(addQuote(clientQuote(other, "2026-12-09"), clientQuoteLine()))
    await run(
      addQuote(
        { ...clientQuote(id, "2026-12-10"), subject: "Silencieux" },
        clientQuoteLine()
      )
    )
    await renderDetail(id)

    const links = screen.getAllByRole("link", { name: /^D-\d{8}-\d{2}/ })
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/quotes/D-20261210-01",
      "/quotes/D-20261209-01"
    ])
    const row = within(links[1] as HTMLElement)
    expect(row.getByText("Supports de téléphone")).toBeTruthy()
    expect(row.getByText("20,00 €")).toBeTruthy()
    expect(row.getByText("Brouillon")).toBeTruthy()
    expect(screen.queryByText("Aucun devis pour ce client.")).toBeNull()
  })

  it("only archives a client who has quotes, and its quotes stay", async () => {
    const id = await run(addClient(boutique))
    await run(addQuote(clientQuote(id, "2026-12-09"), clientQuoteLine()))
    await renderDetail(id)

    expect(screen.queryByRole("button", { name: /Supprimer/ })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Archiver" }))

    await vi.waitFor(() => expect(archive).toHaveBeenCalledWith(id))
    expect(
      (await run(listClientQuotes(id))).map((quote) => quote.quoteNumber)
    ).toEqual(["D-20261209-01"])
    expect(
      (await run(listQuotes)).quotesByTab.all.map((quote) => quote.clientName)
    ).toEqual(["Boutique Tactical Lyon"])
  })

  it("edits the client's email from a prefilled form, then confirms", async () => {
    const id = await run(addClient(boutique))
    await renderDetail(id)

    fireEvent.click(screen.getByRole("button", { name: "Modifier" }))
    const form = within(
      await screen.findByRole("dialog", {
        name: "Modifier : Boutique Tactical Lyon"
      })
    )
    expect((form.getByLabelText("Société") as HTMLInputElement).value).toBe(
      "Boutique Tactical Lyon"
    )
    fill(form, [["Email", "karim@tactical-lyon.fr"]])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Client modifié.")
    )
    expect(edit).toHaveBeenCalledWith(id, {
      ...boutique,
      email: "karim@tactical-lyon.fr"
    })
    expect((await run(getClient(id)))?.email).toBe("karim@tactical-lyon.fr")
  })

  it("refuses an edited email in the wrong format", async () => {
    await renderDetail(await run(addClient(boutique)))

    fireEvent.click(screen.getByRole("button", { name: "Modifier" }))
    const form = within(await screen.findByRole("dialog"))
    fill(form, [["Email", "karim@"]])
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    expect(
      await form.findByText("Email invalide, par exemple contact@exemple.fr.")
    ).toBeTruthy()
    expect(edit).not.toHaveBeenCalled()
  })

  it("archives the client, confirms, then goes back to the list", async () => {
    const id = await run(addClient(boutique))
    const { router } = await renderDetail(id)

    fireEvent.click(screen.getByRole("button", { name: "Archiver" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Boutique Tactical Lyon archivé : masqué des listes, ses devis restent."
      )
    )
    expect(archive).toHaveBeenCalledWith(id)
    expect(await run(listClients)).toEqual([])
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/clients")
    )
  })

  it("restores an archived client from its record", async () => {
    const id = await run(addClient(garage))
    await archiveOnOctober15(id)
    await renderDetail(id)

    expect(screen.queryByRole("button", { name: "Archiver" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Restaurer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Garage Moreau restauré.")
    )
    expect(restore).toHaveBeenCalledWith(id)
    expect((await run(listClients)).map((client) => client.id)).toEqual([id])
  })
})
