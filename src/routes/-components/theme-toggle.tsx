import { MoonIcon, SunIcon } from "lucide-react"

import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const choices = [
  ["light", "Clair"],
  ["dark", "Sombre"],
  ["system", "Système"]
] as const

type Theme = (typeof choices)[number][0]

const isTheme = (value: unknown): value is Theme =>
  choices.some(([choice]) => choice === value)

// The three themes side by side, the side menu's on a desktop.
export function ThemeChoice() {
  const { theme, setTheme } = useTheme()

  return (
    <ToggleGroup
      aria-label="Thème"
      variant="outline"
      spacing={0}
      value={[theme]}
      onValueChange={(value: string[]) => {
        const next = value[0]
        if (isTheme(next)) setTheme(next)
      }}
      className="w-full"
    >
      {choices.map(([value, label]) => (
        // Selected as the active tab of the menu: its pale green, never the
        // primary green of « Nouveau devis ».
        <ToggleGroupItem
          key={value}
          value={value}
          className="h-8 flex-1 px-2 aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-accent-foreground dark:aria-pressed:bg-primary/15 dark:aria-pressed:text-primary"
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

// Light or dark in one button, where the three do not fit: the top bar below
// lg, the folded side menu.
export function ThemeIconToggle() {
  const { setTheme } = useTheme()

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label="Basculer le thème clair / sombre"
      title="Basculer le thème clair / sombre"
      onClick={() =>
        setTheme(
          document.documentElement.classList.contains("dark") ? "light" : "dark"
        )
      }
    >
      <SunIcon aria-hidden className="dark:hidden" />
      <MoonIcon aria-hidden className="hidden dark:block" />
    </Button>
  )
}
