// Static data of the dashboard mockup, taken from the prototype, already formatted for display.

export type QuoteStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "declined"
  | "cancelled"

export type Indicator = { value: string; previous: string }

export type DashboardMonth = {
  label: string
  short: string
  full: string
  // Bar heights as Tailwind classes, relative to the best month.
  revenueBar: string
  netProfitBar: string
  revenue: string
  netProfit: string
  tooltipAlign: "start" | "center" | "end"
}

export type RankedItem = { name: string; amount: string; bar: string }

export type QuoteToFollow = {
  quoteNumber: string
  note: string
  total: string
  status: QuoteStatus
}

export type Workshop = {
  printTime: string
  filament: string
  failedPrints: string
  spoolsBelowThreshold: string
  wearPartAlert: string | null
}

export type Dashboard = {
  revenue: Indicator
  netProfit: Indicator
  realMargin: Indicator
  hourlyEarnings: Indicator
  months: DashboardMonth[]
  topProducts: RankedItem[]
  topClients: RankedItem[]
  quotesToFollow: QuoteToFollow[]
  workshop: Workshop
}

export type DashboardData = { period: string; dashboard: Dashboard | null }

export const dashboardFixture: DashboardData = {
  period: "Décembre 2026, comparé à novembre",
  dashboard: {
    revenue: {
      value: "1 398,66 €",
      previous: "+ 269 % (378,95 € en novembre)"
    },
    netProfit: { value: "1 144,50 €", previous: "238,67 € en novembre" },
    realMargin: { value: "82 %", previous: "63 % en novembre" },
    hourlyEarnings: { value: "26,17 €/h", previous: "9,98 €/h en novembre" },
    months: [
      {
        label: "janv.",
        short: "J",
        full: "Janvier 2026",
        revenueBar: "h-[30%]",
        netProfitBar: "h-[17%]",
        revenue: "419,60 €",
        netProfit: "237,27 €",
        tooltipAlign: "start"
      },
      {
        label: "févr.",
        short: "F",
        full: "Février 2026",
        revenueBar: "h-[38%]",
        netProfitBar: "h-[22%]",
        revenue: "531,49 €",
        netProfit: "307,06 €",
        tooltipAlign: "start"
      },
      {
        label: "mars",
        short: "M",
        full: "Mars 2026",
        revenueBar: "h-[22%]",
        netProfitBar: "h-[12%]",
        revenue: "307,71 €",
        netProfit: "167,49 €",
        tooltipAlign: "center"
      },
      {
        label: "avr.",
        short: "A",
        full: "Avril 2026",
        revenueBar: "h-[49%]",
        netProfitBar: "h-[29%]",
        revenue: "685,34 €",
        netProfit: "404,76 €",
        tooltipAlign: "center"
      },
      {
        label: "mai",
        short: "M",
        full: "Mai 2026",
        revenueBar: "h-[53%]",
        netProfitBar: "h-[31%]",
        revenue: "741,29 €",
        netProfit: "432,68 €",
        tooltipAlign: "center"
      },
      {
        label: "juin",
        short: "J",
        full: "Juin 2026",
        revenueBar: "h-[37%]",
        netProfitBar: "h-[20%]",
        revenue: "517,50 €",
        netProfit: "279,15 €",
        tooltipAlign: "center"
      },
      {
        label: "juil.",
        short: "J",
        full: "Juillet 2026",
        revenueBar: "h-[27%]",
        netProfitBar: "h-[14%]",
        revenue: "377,64 €",
        netProfit: "195,40 €",
        tooltipAlign: "center"
      },
      {
        label: "août",
        short: "A",
        full: "Août 2026",
        revenueBar: "h-[33%]",
        netProfitBar: "h-[18%]",
        revenue: "461,56 €",
        netProfit: "251,23 €",
        tooltipAlign: "center"
      },
      {
        label: "sept.",
        short: "S",
        full: "Septembre 2026",
        revenueBar: "h-[59%]",
        netProfitBar: "h-[37%]",
        revenue: "825,21 €",
        netProfit: "516,42 €",
        tooltipAlign: "center"
      },
      {
        label: "oct.",
        short: "O",
        full: "Octobre 2026",
        revenueBar: "h-[69%]",
        netProfitBar: "h-[44%]",
        revenue: "965,08 €",
        netProfit: "614,12 €",
        tooltipAlign: "center"
      },
      {
        label: "nov.",
        short: "N",
        full: "Novembre 2026",
        revenueBar: "h-[27%]",
        netProfitBar: "h-[17%]",
        revenue: "377,64 €",
        netProfit: "237,27 €",
        tooltipAlign: "end"
      },
      {
        label: "déc.",
        short: "D",
        full: "Décembre 2026",
        revenueBar: "h-[100%]",
        netProfitBar: "h-[82%]",
        revenue: "1 398,66 €",
        netProfit: "1 144,50 €",
        tooltipAlign: "end"
      }
    ],
    topProducts: [
      { name: "Gearbox MP7", amount: "2 694,40 €", bar: "w-[100%]" },
      { name: "Silencieux", amount: "1 175,60 €", bar: "w-[44%]" },
      { name: "Gearbox Vector", amount: "859,74 €", bar: "w-[32%]" },
      { name: "Canon court classique", amount: "305,70 €", bar: "w-[11%]" }
    ],
    topClients: [
      { name: "Boutique Tactical Lyon", amount: "3 912,10 €", bar: "w-[100%]" },
      {
        name: "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
        amount: "1 136,85 €",
        bar: "w-[29%]"
      },
      {
        name: "Airsoft Club des Monts d’Or",
        amount: "488,20 €",
        bar: "w-[12%]"
      }
    ],
    quotesToFollow: [
      {
        quoteNumber: "D-20261128-01",
        note: "Brouillon à terminer et envoyer",
        total: "71,28 €",
        status: "draft"
      },
      {
        quoteNumber: "D-20261110-01",
        note: "Sans réponse depuis 28 jours, expire le 10 déc.",
        total: "51,19 €",
        status: "sent"
      },
      {
        quoteNumber: "D-20261201-01",
        note: "Envoyé le 1 déc., stock d’ABS insuffisant",
        total: "520,07 €",
        status: "sent"
      }
    ],
    workshop: {
      printTime: "41 h",
      filament: "1,02 kg",
      failedPrints: "2, soit 6,40 €",
      spoolsBelowThreshold: "1 sous le seuil",
      wearPartAlert: "Voron 2.4 350 : buse à changer dans environ 25 h"
    }
  }
}

export const emptyDashboardFixture: DashboardData = {
  period: "Décembre 2026, comparé à novembre",
  dashboard: null
}
