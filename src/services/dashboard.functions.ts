import { createServerFn } from "@tanstack/react-start"

import { getDashboard } from "@/services/dashboard.service"
import { run } from "@/services/runtime"

// The dashboard of the month, compared to the previous one.
export const getDashboardFn = createServerFn({ method: "GET" }).handler(() =>
  run(getDashboard)
)
