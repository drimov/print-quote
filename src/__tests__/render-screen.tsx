import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter
} from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"

// Renders a screen inside a router, so its links resolve as in the app.
export async function renderScreen(ui: React.ReactNode) {
  const rootRoute = createRootRoute({ component: () => ui })
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] })
  })
  const result = render(<RouterProvider router={router} />)
  await router.load()
  await screen.findAllByText(/./)
  return result
}
