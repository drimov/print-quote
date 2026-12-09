import { Link } from "@tanstack/react-router"

import { buttonVariants } from "@/components/ui/button"

export function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <p className="text-muted-foreground">
        L’adresse demandée n’existe pas ou a été déplacée.
      </p>
      <Link to="/" className={buttonVariants()}>
        Retour à l’accueil
      </Link>
    </main>
  )
}
