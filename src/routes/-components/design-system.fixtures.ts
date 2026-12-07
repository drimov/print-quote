import { labels } from "@/lib/labels"

// Tailwind only generates class names written out in full.
export const colors = [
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

export const radii = [
  { token: "radius-sm", className: "rounded-sm" },
  { token: "radius-md", className: "rounded-md" },
  { token: "radius-lg", className: "rounded-lg" },
  { token: "radius-xl", className: "rounded-xl" },
  { token: "radius-2xl", className: "rounded-2xl" },
  { token: "radius-3xl", className: "rounded-3xl" },
  { token: "radius-4xl", className: "rounded-4xl" }
] as const

export const profitability = [
  { label: labels.designSystem.totalCost, amount: "110,70 €" },
  { label: labels.designSystem.contributions, amount: "37,55 €" },
  { label: labels.designSystem.paymentFees, amount: "2,66 €" }
] as const

export const genericBadgeVariants = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "link"
] as const

export const buttonVariants = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link"
] as const

export const buttonSizes = ["xs", "sm", "default", "lg"] as const
