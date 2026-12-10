import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { ThemeProvider } from "@/components/theme-provider"
import { ThemeChoice, ThemeIconToggle } from "@/routes/-components/theme-toggle"

// jsdom has no matchMedia: the system theme is light here.
const media = {
  matches: false,
  addEventListener() {},
  removeEventListener() {}
}

const html = () => document.documentElement

// The provider's ScriptOnce needs a router.
function renderToggles() {
  return renderScreen(
    <ThemeProvider>
      <ThemeChoice />
      <ThemeIconToggle />
    </ThemeProvider>
  )
}

const pressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed")

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => media)
  localStorage.clear()
  html().classList.remove("light", "dark")
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("the theme toggles", () => {
  it("follows the system by default", async () => {
    await renderToggles()

    expect(pressed("Système")).toBe("true")
    expect(html().classList.contains("light")).toBe(true)
  })

  it("switches to dark, kept for the next visit, then back to the system", async () => {
    await renderToggles()

    fireEvent.click(screen.getByRole("button", { name: "Sombre" }))

    expect(pressed("Sombre")).toBe("true")
    expect(html().classList.contains("dark")).toBe(true)
    expect(localStorage.getItem("theme")).toBe("dark")

    fireEvent.click(screen.getByRole("button", { name: "Système" }))

    expect(html().classList.contains("light")).toBe(true)
    expect(localStorage.getItem("theme")).toBe("system")
  })

  it("swaps light and dark with the icon button", async () => {
    await renderToggles()
    const toggle = screen.getByRole("button", {
      name: "Basculer le thème clair / sombre"
    })

    fireEvent.click(toggle)
    expect(html().classList.contains("dark")).toBe(true)
    expect(pressed("Sombre")).toBe("true")

    fireEvent.click(toggle)
    expect(html().classList.contains("light")).toBe(true)
    expect(pressed("Clair")).toBe("true")
  })
})
