import {
  CompanyLogoField,
  type SaveCompanyLogo
} from "@/routes/settings/-components/company-logo-field"
import {
  SettingsGroupPanel,
  type GroupSection
} from "@/routes/settings/-components/settings-group-panel"
import type {
  CurrencyAndTimeZone,
  QuoteDefaults,
  QuoteHeader,
  QuoteSettingsView
} from "@/services/settings.service"
import {
  checkCurrencyAndTimeZone,
  checkQuoteDefaults,
  checkQuoteHeader,
  legalNoticeMaxLength,
  quoteHeaderMaxLengths
} from "@/services/settings.validator"

export type SaveQuoteSettings = SaveCompanyLogo & {
  header: (input: QuoteHeader) => Promise<void>
  defaults: (input: QuoteDefaults) => Promise<void>
  currencyAndTimeZone: (input: CurrencyAndTimeZone) => Promise<void>
}

const headerField = (
  id: string,
  name: keyof QuoteHeader,
  label: string
): GroupSection<QuoteHeader>["fields"][number] => ({
  id,
  name,
  label,
  kind: "text",
  maxLength: quoteHeaderMaxLengths[name]
})

const headerSections: GroupSection<QuoteHeader>[] = [
  {
    title: null,
    fields: [
      headerField("s-name", "companyName", "Nom"),
      headerField("s-addr", "companyAddress", "Adresse"),
      headerField("s-siret", "companySiret", "SIRET"),
      headerField("s-mail", "senderEmail", "Email d’envoi"),
      headerField("s-tel", "companyPhone", "Téléphone")
    ]
  }
]

const defaultSections: GroupSection<QuoteDefaults>[] = [
  {
    title: null,
    fields: [
      {
        id: "s-min",
        name: "minimumPriceCents",
        label: "Prix minimum",
        kind: "amount"
      },
      {
        id: "s-dep",
        name: "depositPercent",
        label: "Acompte",
        kind: "percent"
      },
      { id: "s-valid", name: "validityDays", label: "Validité", kind: "days" },
      {
        id: "s-delay",
        name: "leadTimeBusinessDays",
        label: "Délai de réalisation",
        kind: "businessDays"
      },
      {
        id: "s-legal",
        name: "legalNotice",
        label: "Mentions légales du PDF",
        kind: "longText",
        maxLength: legalNoticeMaxLength
      }
    ]
  }
]

// The PDF header, first on the page as on the prototype; its logo is saved on
// its own, as soon as it is chosen.
export function QuoteHeaderPanel({
  quoteSettings,
  companyLogo,
  save
}: {
  quoteSettings: QuoteSettingsView
  companyLogo: string | null
  save: SaveQuoteSettings
}) {
  return (
    <SettingsGroupPanel
      title="En-tête du devis PDF"
      sections={headerSections}
      key={JSON.stringify(quoteSettings.header)}
      values={quoteSettings.header}
      check={checkQuoteHeader}
      save={save.header}
      savedMessage="En-tête enregistré."
      stacked
    >
      <CompanyLogoField logo={companyLogo} save={save} />
    </SettingsGroupPanel>
  )
}

// Currency and time zone, then the defaults of a new quote.
export function QuoteDefaultsPanels({
  quoteSettings,
  save
}: {
  quoteSettings: QuoteSettingsView
  save: SaveQuoteSettings
}) {
  const localeSections: GroupSection<CurrencyAndTimeZone>[] = [
    {
      title: null,
      fields: [
        {
          id: "s-cur",
          name: "currency",
          label: "Devise",
          kind: "select",
          options: quoteSettings.currencies
        },
        {
          id: "s-tz",
          name: "timeZone",
          label: "Fuseau horaire",
          kind: "select",
          options: quoteSettings.timeZones
        }
      ]
    }
  ]
  return (
    <>
      <SettingsGroupPanel
        title="Devise et fuseau horaire"
        sections={localeSections}
        key={JSON.stringify(quoteSettings.currencyAndTimeZone)}
        values={quoteSettings.currencyAndTimeZone}
        check={checkCurrencyAndTimeZone}
        save={save.currencyAndTimeZone}
        savedMessage="Devise et fuseau horaire enregistrés."
      />
      <SettingsGroupPanel
        title="Par défaut sur un nouveau devis"
        sections={defaultSections}
        key={JSON.stringify(quoteSettings.defaults)}
        values={quoteSettings.defaults}
        check={checkQuoteDefaults}
        save={save.defaults}
        savedMessage="Valeurs par défaut enregistrées."
      />
    </>
  )
}
