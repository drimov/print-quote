import {
  Document,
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

// The standard fonts write the Windows-1252 characters only: the minus sign of
// a discount becomes a hyphen.
const printable = (text: string) => text.replaceAll("−", "-")

export function QuotePdfDocument({ pdf }: { pdf: QuotePdf }) {
  return (
    <Document title={pdf.title} language="fr">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.party}>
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
              {total.label}{" "}
              <Text style={styles.bold}>{printable(total.value)}</Text>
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
  return new Uint8Array(await renderToBuffer(<QuotePdfDocument pdf={pdf} />))
}
