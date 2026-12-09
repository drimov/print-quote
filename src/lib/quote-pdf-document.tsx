import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer
} from "@react-pdf/renderer"

import type { QuotePdf } from "@/services/quote-pdf.service"

// The PDF file sent to the client, laid out as the preview of the quote
// screen. It reads only the prepared PDF (QuotePdf): no cost, margin or profit
// can reach it. Black on white, in Helvetica, one of the PDF's standard fonts:
// nothing to load from the disk.
const ink = "#1c1e20"

const styles = StyleSheet.create({
  page: {
    padding: 48,
    fontFamily: "Helvetica",
    fontSize: 10,
    lineHeight: 1.45,
    color: ink
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24,
    marginBottom: 20
  },
  party: { maxWidth: "48%" },
  logo: {
    maxWidth: 160,
    maxHeight: 56,
    objectFit: "contain",
    objectPosition: "left",
    marginBottom: 6
  },
  client: { maxWidth: "48%", textAlign: "right" },
  bold: { fontFamily: "Helvetica-Bold" },
  company: { fontFamily: "Helvetica-Bold", fontSize: 13 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 17, marginBottom: 2 },
  intro: { marginBottom: 14 },
  row: {
    flexDirection: "row",
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: "#c8c9ca"
  },
  headRow: {
    flexDirection: "row",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: ink,
    fontFamily: "Helvetica-Bold"
  },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 8 },
  quantity: { width: 40, textAlign: "right" },
  price: { width: 80, textAlign: "right" },
  totals: { marginTop: 10, gap: 3 },
  total: { textAlign: "right" },
  terms: { marginTop: 14 },
  approval: {
    alignSelf: "flex-end",
    width: 220,
    height: 70,
    marginTop: 18,
    padding: 6,
    borderWidth: 1,
    borderColor: ink
  }
})

// The standard fonts write the Windows-1252 characters only. Any other
// character of a text is replaced by its base letter (accents removed) when it
// has one, by a hyphen for the minus sign, else by a question mark.
const windows1252Extra = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ")
const isWindows1252 = (char: string) => {
  const code = char.codePointAt(0) ?? 0
  return (
    code === 0x0a ||
    (code >= 0x20 && code <= 0x7e) ||
    (code >= 0xa0 && code <= 0xff) ||
    windows1252Extra.has(char)
  )
}

export const printable = (text: string) =>
  Array.from(text.normalize("NFC").replaceAll("−", "-"), (char) => {
    if (isWindows1252(char)) return char
    const base = char.normalize("NFD").replace(/\p{M}/gu, "")
    return base !== "" && Array.from(base).every(isWindows1252) ? base : "?"
  }).join("")

export const printablePdf = (pdf: QuotePdf): QuotePdf => ({
  ...pdf,
  title: printable(pdf.title),
  company: {
    name: pdf.company.name && printable(pdf.company.name),
    lines: pdf.company.lines.map(printable)
  },
  client: {
    name: printable(pdf.client.name),
    lines: pdf.client.lines.map(printable)
  },
  intro: printable(pdf.intro),
  lines: pdf.lines.map((line) => ({
    ...line,
    name: printable(line.name),
    unitPrice: printable(line.unitPrice),
    total: printable(line.total)
  })),
  totals: pdf.totals.map((total) => ({
    label: printable(total.label),
    value: printable(total.value)
  })),
  terms: pdf.terms.map(printable),
  approval: printable(pdf.approval)
})

// The logo's data URL as the bytes the renderer takes, with their format.
function logoSource(dataUrl: string) {
  const [meta = "", base64 = ""] = dataUrl.split(",")
  return {
    data: Buffer.from(base64, "base64"),
    format: meta.includes("image/png") ? ("png" as const) : ("jpg" as const)
  }
}

export function QuotePdfDocument({ pdf }: { pdf: QuotePdf }) {
  return (
    <Document title={pdf.title} language="fr">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.party}>
            {pdf.logo ? (
              <Image src={logoSource(pdf.logo)} style={styles.logo} />
            ) : null}
            {pdf.company.name ? (
              <Text style={styles.company}>{pdf.company.name}</Text>
            ) : null}
            {pdf.company.lines.map((line, index) => (
              <Text key={`${index}-${line}`}>{line}</Text>
            ))}
          </View>
          <View style={styles.client}>
            <Text style={styles.bold}>{pdf.client.name}</Text>
            {pdf.client.lines.map((line, index) => (
              <Text key={`${index}-${line}`}>{line}</Text>
            ))}
          </View>
        </View>
        <Text style={styles.title}>{pdf.title}</Text>
        <Text style={styles.intro}>{pdf.intro}</Text>
        <View style={styles.headRow}>
          <Text style={styles.name}>Désignation</Text>
          <Text style={styles.quantity}>Qté</Text>
          <Text style={styles.price}>PU HT</Text>
          <Text style={styles.price}>Total HT</Text>
        </View>
        {pdf.lines.map((line) => (
          <View key={line.id} style={styles.row} wrap={false}>
            <Text style={styles.name}>{line.name}</Text>
            <Text style={styles.quantity}>{line.quantity}</Text>
            <Text style={styles.price}>{line.unitPrice}</Text>
            <Text style={styles.price}>{line.total}</Text>
          </View>
        ))}
        <View style={styles.totals} wrap={false}>
          {pdf.totals.map((total) => (
            <Text key={total.label} style={styles.total}>
              {total.label} <Text style={styles.bold}>{total.value}</Text>
            </Text>
          ))}
        </View>
        <Text style={styles.terms}>{pdf.terms.join(" ")}</Text>
        <View style={styles.approval} wrap={false}>
          <Text>{pdf.approval}</Text>
        </View>
      </Page>
    </Document>
  )
}

// The PDF file of a quote, rendered on the server.
export async function renderQuotePdf(
  pdf: QuotePdf
): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await renderToBuffer(<QuotePdfDocument pdf={printablePdf(pdf)} />)
  )
}
