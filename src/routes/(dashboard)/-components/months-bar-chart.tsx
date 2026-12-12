import { Bar, BarChart, XAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent
} from "@/components/ui/chart"
import {
  formatMonthInitial,
  formatMonthYear,
  formatShortMonth
} from "@/lib/format"
import { cn } from "@/lib/utils"
import type { DashboardMonth } from "@/services/dashboard.service"

// The bars of the dashboard's 12 months, in their own module: Recharts is
// loaded apart, once the page shows (dashboard-screen.tsx).

// The two series of the chart, in the theme's chart colors.
const chartConfig = {
  revenue: { label: "Chiffre d’affaires", color: "var(--chart-5)" },
  netProfit: { label: "Bénéfice net", color: "var(--chart-1)" }
} satisfies ChartConfig

// A month under its bars: its initial on a phone, its short name above.
function MonthTick({
  x,
  y,
  payload
}: {
  x?: number | string
  y?: number | string
  payload?: { value: string }
}) {
  const month = payload?.value ?? ""
  return (
    <text
      x={x}
      y={y}
      dy={12}
      textAnchor="middle"
      className="fill-muted-foreground text-xs"
    >
      <tspan className="md:hidden">{formatMonthInitial(month)}</tspan>
      <tspan className="hidden md:inline">{formatShortMonth(month)}</tspan>
    </text>
  )
}

export default function MonthsBarChart({
  months,
  money
}: {
  months: DashboardMonth[]
  money: (cents: number) => string
}) {
  const first = months[0]?.month ?? ""
  const data = months.map((month) => ({
    month: month.month,
    revenue: month.revenueCents,
    netProfit: month.netProfitCents
  }))
  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto min-h-[190px] w-full flex-1"
    >
      <BarChart accessibilityLayer data={data} barGap={2}>
        <XAxis
          dataKey="month"
          tickLine={false}
          interval={0}
          tick={<MonthTick />}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) =>
                formatMonthYear(String(payload[0]?.payload?.month ?? first))
              }
              formatter={(value, name) => (
                <span className="flex w-full items-center gap-1.5">
                  <i
                    className={cn(
                      "size-2 flex-none",
                      name === "revenue" ? "bg-chart-5" : "bg-chart-1"
                    )}
                  />
                  {chartConfig[name as keyof typeof chartConfig].label}
                  <b className="ml-auto pl-3 tabular-nums">
                    {money(Number(value))}
                  </b>
                </span>
              )}
            />
          }
        />
        {/* No growing animation: the figures show at once, calm. */}
        <Bar
          dataKey="revenue"
          fill="var(--color-revenue)"
          isAnimationActive={false}
        />
        <Bar
          dataKey="netProfit"
          fill="var(--color-netProfit)"
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  )
}
