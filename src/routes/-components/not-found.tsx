import { Link } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"
import { labels } from "@/lib/labels"

export function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">{labels.notFound.title}</h1>
      <p className="text-muted-foreground">{labels.notFound.description}</p>
      <Button render={<Link to="/" />}>{labels.notFound.backHome}</Button>
    </main>
  )
}
