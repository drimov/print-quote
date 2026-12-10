import { Link } from "@tanstack/react-router"
import {
  ChevronLeft,
  ChevronRight,
  CircleDot,
  FileText,
  Layers,
  LayoutDashboard,
  Package,
  Plus,
  Printer,
  SlidersHorizontal,
  User
} from "lucide-react"
import { useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ThemeChoice, ThemeIconToggle } from "@/routes/-components/theme-toggle"

const nav = [
  { to: "/", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { to: "/quotes", label: "Devis", icon: FileText, exact: false },
  { to: "/products", label: "Produits", icon: Package, exact: false },
  { to: "/spools", label: "Bobines", icon: CircleDot, exact: false },
  { to: "/clients", label: "Clients", icon: User, exact: false },
  { to: "/printers", label: "Imprimantes", icon: Printer, exact: false },
  { to: "/settings", label: "Réglages", icon: SlidersHorizontal, exact: false }
] as const

function Brand({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 font-heading font-bold text-foreground",
        className
      )}
    >
      <Layers className="size-5 text-primary" aria-hidden />
      print-quote
    </span>
  )
}

// Side menu on a desktop (foldable to icons), top bar with a drawer below lg.
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const folded = collapsed && !drawerOpen

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground lg:flex-row">
      <header className="flex h-14 items-center justify-between border-b border-sidebar-border bg-sidebar px-3 lg:hidden">
        <Brand className="text-base" />
        <div className="flex items-center gap-2">
          <ThemeIconToggle />
          <Button
            variant="outline"
            className="h-9 bg-card px-3.5 font-semibold"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(!drawerOpen)}
          >
            {drawerOpen ? "Fermer le menu" : "Menu"}
          </Button>
        </div>
      </header>

      <nav
        aria-label="Navigation"
        className={cn(
          "flex-col gap-1 border-sidebar-border bg-sidebar p-3 lg:sticky lg:top-0 lg:flex lg:h-screen lg:border-r",
          drawerOpen ? "flex border-b" : "hidden",
          folded ? "lg:w-16 lg:px-2" : "lg:w-55"
        )}
      >
        <div
          className={cn(
            "hidden items-center gap-1.5 pb-3.5 lg:flex",
            folded ? "justify-center" : "justify-between"
          )}
        >
          {!folded && <Brand className="pl-2 text-[17px]" />}
          <Button
            variant="ghost"
            size="icon-lg"
            className="aria-expanded:bg-transparent"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Déplier le menu" : "Réduire le menu"}
            title={collapsed ? "Déplier le menu" : "Réduire le menu"}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </Button>
        </div>
        {nav.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact }}
            aria-label={folded ? label : undefined}
            title={folded ? label : undefined}
            onClick={() => setDrawerOpen(false)}
            className={cn(
              "flex h-9.5 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:text-foreground",
              "data-[status=active]:bg-accent data-[status=active]:text-foreground data-[status=active]:shadow-[inset_3px_0_0_var(--primary)]",
              folded && "justify-center px-0"
            )}
          >
            <Icon className="size-4.5 shrink-0" aria-hidden />
            {!folded && <span>{label}</span>}
          </Link>
        ))}
        <span className="min-h-4 flex-1" />
        <Link
          to="/quotes/new"
          onClick={() => setDrawerOpen(false)}
          aria-label={folded ? "Nouveau devis" : undefined}
          title={folded ? "Nouveau devis" : undefined}
          className={buttonVariants({ className: "h-9" })}
        >
          <Plus aria-hidden />
          {!folded && "Nouveau devis"}
        </Link>
        {/* The theme: in the top bar below lg, at the foot of the side menu. */}
        {folded ? (
          <div className="hidden justify-center pt-2 lg:flex">
            <ThemeIconToggle />
          </div>
        ) : (
          <div className="hidden flex-col gap-1.5 pt-3 lg:flex">
            <span className="px-1 text-xs font-semibold text-muted-foreground">
              Thème
            </span>
            <ThemeChoice />
          </div>
        )}
      </nav>

      <main className="flex min-w-0 flex-1 flex-col p-4 md:px-7 md:py-6">
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4.5">
          {children}
        </div>
      </main>
    </div>
  )
}
