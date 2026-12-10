import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { ThemeProvider } from "@/components/theme-provider"
import { AppShell } from "@/routes/-components/app-shell"

// jsdom has no matchMedia: the system theme is light here.
const media = {
  matches: false,
  addEventListener() {},
  removeEventListener() {}
}

const toggleName = "Basculer le thème clair / sombre"

function renderShell() {
  return renderScreen(
    <ThemeProvider>
      <AppShell>
        <p>contenu</p>
      </AppShell>
    </ThemeProvider>
  )
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => media)
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("the theme in the app shell", () => {
  it("puts the icon button in the top bar and the three buttons in the unfolded menu", async () => {
    await renderShell()
    const topBar = screen.getByRole("banner")
    const menu = screen.getByRole("navigation", { name: "Navigation" })

    expect(
      within(topBar).getByRole("button", { name: toggleName })
    ).toBeTruthy()
    expect(within(topBar).queryByRole("group", { name: "Thème" })).toBeNull()

    expect(within(menu).getByRole("group", { name: "Thème" })).toBeTruthy()
    for (const label of ["Clair", "Sombre", "Système"]) {
      expect(within(menu).getByRole("button", { name: label })).toBeTruthy()
    }
    expect(within(menu).queryByRole("button", { name: toggleName })).toBeNull()
  })

  it("swaps the three buttons for the icon button once the menu is folded", async () => {
    await renderShell()
    const menu = screen.getByRole("navigation", { name: "Navigation" })

    fireEvent.click(screen.getByRole("button", { name: "Réduire le menu" }))

    expect(within(menu).getByRole("button", { name: toggleName })).toBeTruthy()
    expect(within(menu).queryByRole("group", { name: "Thème" })).toBeNull()
  })
})
