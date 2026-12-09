import { createFileRoute } from "@tanstack/react-router"

import { ProductsScreen } from "@/routes/products/-components/products-screen"
import { productsFixture } from "@/routes/products/-components/products.fixtures"

export const Route = createFileRoute("/products/")({
  loader: () => productsFixture,
  component: Products
})

function Products() {
  const data = Route.useLoaderData()
  return <ProductsScreen {...data} />
}
