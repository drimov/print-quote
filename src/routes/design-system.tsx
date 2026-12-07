import { createFileRoute } from "@tanstack/react-router"
import { toast } from "sonner"

import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { assertDev } from "@/lib/dev-only"
import { labels } from "@/lib/labels"
import { cn } from "@/lib/utils"

export const Route = createFileRoute("/design-system")({
  beforeLoad: () => assertDev(),
  component: DesignSystem
})

// Tailwind only generates class names written out in full.
const colors = [
  { token: "background", className: "bg-background" },
  { token: "foreground", className: "bg-foreground" },
  { token: "card", className: "bg-card" },
  { token: "card-foreground", className: "bg-card-foreground" },
  { token: "popover", className: "bg-popover" },
  { token: "popover-foreground", className: "bg-popover-foreground" },
  { token: "primary", className: "bg-primary" },
  { token: "primary-foreground", className: "bg-primary-foreground" },
  { token: "secondary", className: "bg-secondary" },
  { token: "secondary-foreground", className: "bg-secondary-foreground" },
  { token: "muted", className: "bg-muted" },
  { token: "muted-foreground", className: "bg-muted-foreground" },
  { token: "accent", className: "bg-accent" },
  { token: "accent-foreground", className: "bg-accent-foreground" },
  { token: "destructive", className: "bg-destructive" },
  { token: "success", className: "bg-success" },
  { token: "status-draft", className: "bg-status-draft" },
  { token: "status-sent", className: "bg-status-sent" },
  { token: "status-accepted", className: "bg-status-accepted" },
  { token: "status-declined", className: "bg-status-declined" },
  { token: "pei", className: "bg-pei" },
  { token: "pei-dot", className: "bg-pei-dot" },
  { token: "pei-foreground", className: "bg-pei-foreground" },
  { token: "border", className: "bg-border" },
  { token: "input", className: "bg-input" },
  { token: "ring", className: "bg-ring" },
  { token: "chart-1", className: "bg-chart-1" },
  { token: "chart-2", className: "bg-chart-2" },
  { token: "chart-3", className: "bg-chart-3" },
  { token: "chart-4", className: "bg-chart-4" },
  { token: "chart-5", className: "bg-chart-5" },
  { token: "sidebar", className: "bg-sidebar" },
  { token: "sidebar-foreground", className: "bg-sidebar-foreground" },
  { token: "sidebar-primary", className: "bg-sidebar-primary" },
  {
    token: "sidebar-primary-foreground",
    className: "bg-sidebar-primary-foreground"
  },
  { token: "sidebar-accent", className: "bg-sidebar-accent" },
  {
    token: "sidebar-accent-foreground",
    className: "bg-sidebar-accent-foreground"
  },
  { token: "sidebar-border", className: "bg-sidebar-border" },
  { token: "sidebar-ring", className: "bg-sidebar-ring" }
] as const

const radii = [
  { token: "radius-sm", className: "rounded-sm" },
  { token: "radius-md", className: "rounded-md" },
  { token: "radius-lg", className: "rounded-lg" },
  { token: "radius-xl", className: "rounded-xl" },
  { token: "radius-2xl", className: "rounded-2xl" },
  { token: "radius-3xl", className: "rounded-3xl" },
  { token: "radius-4xl", className: "rounded-4xl" }
] as const

const profitability = [
  { label: labels.designSystem.totalCost, amount: "110,70 €" },
  { label: labels.designSystem.contributions, amount: "37,55 €" },
  { label: labels.designSystem.paymentFees, amount: "2,66 €" }
] as const

const badgeVariants = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "link"
] as const

const buttonVariants = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link"
] as const

const buttonSizes = ["xs", "sm", "default", "lg"] as const

function DesignSystem() {
  const { theme, setTheme } = useTheme()

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">Design system</h1>
        <div className="flex gap-2">
          <Button
            variant={theme === "light" ? "default" : "outline"}
            onClick={() => setTheme("light")}
          >
            {labels.designSystem.light}
          </Button>
          <Button
            variant={theme === "dark" ? "default" : "outline"}
            onClick={() => setTheme("dark")}
          >
            {labels.designSystem.dark}
          </Button>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{labels.designSystem.colors}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {colors.map(({ token, className }) => (
            <li key={token} className="flex items-center gap-3">
              <span
                className={cn("size-10 shrink-0 rounded-md border", className)}
              />
              <code className="text-xs break-all">--{token}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{labels.designSystem.radii}</h2>
        <ul className="flex flex-wrap gap-4">
          {radii.map(({ token, className }) => (
            <li key={token} className="flex flex-col items-center gap-2">
              <span className={cn("size-14 border bg-muted", className)} />
              <code className="text-xs">--{token}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">
          {labels.designSystem.typography}
        </h2>
        <p className="font-heading text-3xl font-bold">
          font-heading, Chakra Petch
        </p>
        <p className="font-sans">font-sans, Barlow</p>
        <p className="text-muted-foreground">text-muted-foreground</p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">
          {labels.designSystem.patterns}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 bg-card p-6 corner-cut">
            <code className="text-xs">corner-cut</code>
            <p className="text-sm text-muted-foreground">
              {labels.designSystem.cornerCutDescription}
            </p>
          </div>
          <div className="flex flex-col gap-1 p-6 pei-plate corner-cut">
            <code className="text-xs">pei-plate</code>
            <p className="font-heading text-4xl font-bold tabular-nums">
              177,12 €
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Badge</h2>
        <div className="flex flex-wrap gap-2">
          <Badge variant="draft">{labels.designSystem.draft}</Badge>
          <Badge variant="sent">{labels.designSystem.sent}</Badge>
          <Badge variant="accepted">{labels.designSystem.accepted}</Badge>
          <Badge variant="declined">{labels.designSystem.declined}</Badge>
          <Badge variant="success">{labels.designSystem.success}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {badgeVariants.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Button</h2>
        {buttonVariants.map((variant) => (
          <div key={variant} className="flex flex-wrap items-center gap-2">
            {buttonSizes.map((size) => (
              <Button key={size} variant={variant} size={size}>
                {variant} {size}
              </Button>
            ))}
            <Button variant={variant} disabled>
              {variant} disabled
            </Button>
          </div>
        ))}
      </section>

      <section className="flex max-w-sm flex-col gap-4">
        <h2 className="text-lg font-semibold">
          {labels.designSystem.inputAndLabel}
        </h2>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ds-input">Label</Label>
          <Input id="ds-input" placeholder="Placeholder" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ds-input-invalid">
            {labels.designSystem.invalid}
          </Label>
          <Input
            id="ds-input-invalid"
            aria-invalid
            defaultValue={labels.designSystem.value}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ds-input-disabled">
            {labels.designSystem.disabled}
          </Label>
          <Input
            id="ds-input-disabled"
            disabled
            defaultValue={labels.designSystem.value}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Card</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{labels.designSystem.quoteTitle}</CardTitle>
              <CardDescription>
                {labels.designSystem.quoteDescription}
              </CardDescription>
              <CardAction>
                <Badge variant="sent">{labels.designSystem.sent}</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-1">
              <span className="text-muted-foreground">
                {labels.designSystem.priceExcludingTax}
              </span>
              <span className="font-heading text-2xl font-bold tabular-nums">
                177,12 €
              </span>
            </CardContent>
            <CardFooter className="flex-wrap gap-2 py-3">
              <Button>{labels.designSystem.markAccepted}</Button>
              <Button variant="outline">{labels.designSystem.exportPdf}</Button>
            </CardFooter>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{labels.designSystem.profitability}</CardTitle>
              <CardDescription>
                {labels.designSystem.profitabilityDescription}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <dl className="flex flex-col gap-2 tabular-nums">
                {profitability.map(({ label, amount }) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>{amount}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-baseline justify-between gap-4 p-3 pei-plate [--cut-size:8px] corner-cut">
                <span className="font-semibold">
                  {labels.designSystem.netProfit}
                </span>
                <span className="font-heading text-2xl font-bold tabular-nums">
                  26,21 €
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Sonner</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => toast(labels.designSystem.message)}
          >
            toast
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.success(labels.designSystem.success)}
          >
            toast.success
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.error(labels.designSystem.error)}
          >
            toast.error
          </Button>
        </div>
      </section>
    </main>
  )
}
