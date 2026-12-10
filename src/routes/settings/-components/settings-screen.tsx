import { useCurrency } from "@/routes/-components/currency"
import { FixedCostsPanel } from "@/routes/settings/-components/fixed-costs-panel"
import {
  PrintTimePanel,
  ProductionCostsPanels,
  type SaveProductionCosts
} from "@/routes/settings/-components/production-costs-panels"
import {
  QuoteDefaultsPanels,
  QuoteHeaderPanel,
  type SaveQuoteSettings
} from "@/routes/settings/-components/quote-settings-panels"
import type {
  FixedCostsInput,
  FixedCostsView,
  ProductionCostsView,
  QuoteSettingsView
} from "@/services/settings.service"

export function SettingsScreen({
  fixedCosts,
  saveFixedCosts,
  productionCosts,
  saveProductionCosts,
  quoteSettings,
  companyLogo,
  saveQuoteSettings
}: {
  fixedCosts: FixedCostsView | null
  saveFixedCosts: (input: FixedCostsInput) => Promise<void>
  productionCosts: ProductionCostsView
  saveProductionCosts: SaveProductionCosts
  quoteSettings: QuoteSettingsView
  // The logo of the PDF header, as a data URL; null without one.
  companyLogo: string | null
  saveQuoteSettings: SaveQuoteSettings
}) {
  const currency = useCurrency()
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-[30px] leading-[1.45] font-bold">
          Réglages
        </h1>
        <p className="text-sm text-muted-foreground">
          Un réglage enregistré s’applique aux nouveaux devis, et un brouillon
          peut être recalculé. Un devis envoyé, accepté, refusé ou annulé garde
          ses prix.
        </p>
      </div>
      {/* The panels write their amounts as text once, at mount: a new currency remounts them. */}
      <div key={currency} className="columns-[3_300px] gap-x-4">
        {/* The groups in the order of the prototype. */}
        <QuoteHeaderPanel
          quoteSettings={quoteSettings}
          companyLogo={companyLogo}
          save={saveQuoteSettings}
        />
        <FixedCostsPanel
          key={JSON.stringify(fixedCosts)}
          fixedCosts={fixedCosts}
          saveFixedCosts={saveFixedCosts}
        />
        <ProductionCostsPanels
          productionCosts={productionCosts}
          save={saveProductionCosts}
        />
        <QuoteDefaultsPanels
          quoteSettings={quoteSettings}
          save={saveQuoteSettings}
        />
        <PrintTimePanel
          key={String(productionCosts.roundPrintTimeUp)}
          roundPrintTimeUp={productionCosts.roundPrintTimeUp}
          save={saveProductionCosts.printTimeRounding}
        />
      </div>
    </>
  )
}
