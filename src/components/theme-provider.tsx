import { ScriptOnce } from "@tanstack/react-router"
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore
} from "react"

type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const isTheme = (value: unknown): value is Theme =>
  value === "light" || value === "dark" || value === "system"

const getThemeScript = (storageKey: string, defaultTheme: Theme) => `(() => {
  try {
    const stored = localStorage.getItem(${JSON.stringify(storageKey)})
    const theme = ["light", "dark", "system"].includes(stored) ? stored : ${JSON.stringify(defaultTheme)}
    const resolved = theme === "system"
      ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : theme
    document.documentElement.classList.add(resolved)
    document.documentElement.style.colorScheme = resolved
  } catch {}
})()`

const resolveTheme = (theme: Theme) =>
  theme === "system"
    ? globalThis.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
    : theme

const applyTheme = (theme: Theme) => {
  const root = globalThis.document.documentElement
  const resolved = resolveTheme(theme)
  root.classList.remove("light", "dark")
  root.classList.add(resolved)
  root.style.colorScheme = resolved
}

const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  // Another tab changed the theme.
  globalThis.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    globalThis.removeEventListener("storage", listener)
  }
}

const ThemeProviderContext = createContext<ThemeProviderState | undefined>(
  undefined
)

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "theme"
}: ThemeProviderProps) {
  // The server renders defaultTheme; the client reads localStorage after hydration.
  const theme = useSyncExternalStore(
    subscribe,
    () => {
      const stored = globalThis.localStorage.getItem(storageKey)
      return isTheme(stored) ? stored : defaultTheme
    },
    () => defaultTheme
  )

  useEffect(() => {
    applyTheme(theme)
    if (theme !== "system") return
    const media = globalThis.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => applyTheme("system")
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [theme])

  const setTheme = (next: Theme) => {
    globalThis.localStorage.setItem(storageKey, next)
    for (const listener of listeners) listener()
  }

  return (
    <ThemeProviderContext value={{ theme, setTheme }}>
      <ScriptOnce>{getThemeScript(storageKey, defaultTheme)}</ScriptOnce>
      {children}
    </ThemeProviderContext>
  )
}

export function useTheme() {
  const context = useContext(ThemeProviderContext)
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider")
  }
  return context
}
