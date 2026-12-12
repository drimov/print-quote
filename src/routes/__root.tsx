import { TanStackDevtools } from "@tanstack/react-devtools"
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState
} from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"

import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { AppShell } from "@/routes/-components/app-shell"
import { CurrencyProvider } from "@/routes/-components/currency"
import { getCurrencyFn } from "@/services/settings.functions"

import appCss from "@/styles.css?url"

const pagesWithoutShell = ["/design-system"]

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "print-quote" }
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }
    ]
  }),
  // The currency of the settings, for every amount of every screen; reloaded
  // by router.invalidate() once the settings are saved, never on a mere
  // navigation.
  loader: async () => ({ currency: await getCurrencyFn() }),
  staleTime: Infinity,
  shellComponent: RootDocument,
  component: RootLayout
})

function RootLayout() {
  const { currency } = Route.useLoaderData()
  const pathname = useRouterState({
    select: (state) => state.location.pathname
  })

  return (
    <CurrencyProvider currency={currency}>
      {pagesWithoutShell.includes(pathname) ? (
        <Outlet />
      ) : (
        <AppShell>
          <Outlet />
        </AppShell>
      )}
    </CurrencyProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider defaultTheme="system" storageKey="theme">
          {children}
          <Toaster />
        </ThemeProvider>
        <TanStackDevtools
          config={{ position: "bottom-right" }}
          plugins={[
            { name: "Tanstack Router", render: <TanStackRouterDevtoolsPanel /> }
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
