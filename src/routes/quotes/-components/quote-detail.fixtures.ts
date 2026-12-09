// Static data of the quote detail mockup, taken from the prototype (DATA.quotes), already formatted for display.

export type QuoteStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "declined"
  | "cancelled"

export type ChartColor =
  | "chart-1"
  | "chart-2"
  | "chart-3"
  | "chart-4"
  | "chart-5"

export type CostItem = { label: string; amount: string; chart: ChartColor }

export type LaborStep = {
  label: string
  amount: string
  minutes: string
  rate: string
}

// Steps of one frequency: once per batch, per plate or per piece.
export type LaborGroup = { title: string; steps: LaborStep[] }

// A labor step whose minutes are typed on the line (one-off piece on a draft).
export type LaborEditStep = {
  id: string
  label: string
  minutes: string
  amount: string
}

export type LaborEditGroup = { title: string; steps: LaborEditStep[] }

export type QuoteLine = {
  name: string
  quantity: string
  origin: string
  fromCatalog: boolean
  // Minutes typed per step, on a one-off piece of a draft; null when read only.
  laborEdit: LaborEditGroup[] | null
  realMargin: string
  spool: string
  grams: string
  printer: string
  plates: string
  salePrice: string
  unitPrice: string
  costPrice: string
  costs: CostItem[]
  laborGroups: LaborGroup[]
}

export type Figure = { label: string; value: string }

export type QuoteDetail = {
  quoteNumber: string
  status: QuoteStatus
  clientName: string
  subject: string
  issuedOn: string
  validUntil: string
  settingsChanged: boolean
  stockWarning: string | null
  cancelNote: string | null
  // What the summary bar's warning icon says: missing stock, or a draft to recalculate.
  issues: string | null
  lines: QuoteLine[]
  adjustments: {
    rushSurcharge: string
    discount: string
    deposit: string
    validity: string
    leadTime: string
  }
  total: string
  summaryLines: Figure[]
  netProfit: string
  costPrice: string
  realMargin: string
  hourlyEarnings: string
  timeSpent: string
  prints: string[]
  email: { to: string; subject: string; body: string; attachment: string }
  pdf: {
    clientName: string
    clientAddress: string
    issued: string
    totals: Figure[]
    terms: string
  }
  printForm: { spools: string[]; filamentUsed: string }
}

export const quoteDetails: Record<string, QuoteDetail> = {
  "D-20261208-01": {
    quoteNumber: "D-20261208-01",
    status: "draft",
    clientName: "Thomas Rey",
    subject: "Canon court, pièce unique",
    issuedOn: "8 déc.",
    validUntil: "7 janv. 2027",
    settingsChanged: true,
    stockWarning: null,
    cancelNote: null,
    issues: "Réglages modifiés depuis le calcul : à recalculer.",
    lines: [
      {
        name: "1-barrel-short",
        quantity: "1",
        origin: "Pièce ponctuelle",
        fromCatalog: false,
        laborEdit: [
          {
            title: "Une fois par lot",
            steps: [
              {
                id: "q-m0",
                label: "Design et réparation",
                minutes: "0 min",
                amount: "0,00 €"
              },
              {
                id: "q-m1",
                label: "Préparation dans le slicer",
                minutes: "10 min",
                amount: "5,00 €"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                id: "q-m2",
                label: "Lancement",
                minutes: "5 min",
                amount: "2,50 €"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                id: "q-m3",
                label: "Retrait et supports",
                minutes: "2 min",
                amount: "1,00 €"
              },
              {
                id: "q-m4",
                label: "Finition",
                minutes: "3 min",
                amount: "1,50 €"
              },
              {
                id: "q-m5",
                label: "Contrôle qualité",
                minutes: "1 min",
                amount: "1,00 €"
              }
            ]
          }
        ],
        realMargin: "55 %",
        spool: "ABS Artillery turquoise",
        grams: "17 g",
        printer: "Voron 2.4 350",
        plates: "1 plateau de 1 h 13",
        salePrice: "30,19 €",
        unitPrice: "30,19 €",
        costPrice: "13,59 €",
        costs: [
          {
            label: "Filament",
            amount: "0,31 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,05 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "0,34 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "0,06 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "0,12 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "1,70 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "13,50 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "2,50 €",
                minutes: "5 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "1,50 €",
                minutes: "3 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "2,50 €",
                minutes: "5 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "2,00 €",
                minutes: "2 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "30,19 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "9,06 €"
      }
    ],
    netProfit: "16,61 €",
    costPrice: "13,59 €",
    realMargin: "55 %",
    hourlyEarnings: "10,61 €/h",
    timeSpent: "1 h 34",
    prints: [],
    email: {
      to: "thomas.rey@exemple.fr",
      subject: "Devis D-20261208-01 : Canon court, pièce unique",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Canon court, pièce unique. Il est valable jusqu’au 7 janv. 2027. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261208-01.pdf joint"
    },
    pdf: {
      clientName: "Thomas Rey",
      clientAddress: "3 place Carnot, 69002 Lyon",
      issued:
        "Émis le 8 déc. 2026, valable jusqu’au 7 janv. 2027. Objet : Canon court, pièce unique.",
      totals: [
        {
          label: "Total HT",
          value: "30,19 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "9,06 €"
        },
        {
          label: "Solde à la livraison",
          value: "21,13 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261202-01": {
    quoteNumber: "D-20261202-01",
    status: "accepted",
    clientName: "Boutique Tactical Lyon",
    subject: "Gearbox MP7 et silencieux",
    issuedOn: "2 déc.",
    validUntil: "1 janv. 2027",
    settingsChanged: false,
    stockWarning: null,
    cancelNote: null,
    issues: null,
    lines: [
      {
        name: "Gearbox MP7",
        quantity: "4",
        origin: "Produit du catalogue",
        fromCatalog: true,
        laborEdit: null,
        realMargin: "89 %",
        spool: "ASA Polymaker noir",
        grams: "380 g",
        printer: "Voron 2.4 350",
        plates: "4 plateaux de 5 h 48",
        salePrice: "1 156,28 €",
        unitPrice: "289,07 €",
        costPrice: "127,19 €",
        costs: [
          {
            label: "Filament",
            amount: "10,07 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,84 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "6,47 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "1,51 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "2,32 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "32,48 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "73,50 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "7,50 €",
                minutes: "15 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "10,00 €",
                minutes: "20 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "12,00 €",
                minutes: "24 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "24,00 €",
                minutes: "48 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "20,00 €",
                minutes: "20 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      },
      {
        name: "Silencieux",
        quantity: "10",
        origin: "Produit du catalogue",
        fromCatalog: true,
        laborEdit: null,
        realMargin: "50 %",
        spool: "PETG Prusament noir galaxie",
        grams: "480 g",
        printer: "Voron 2.4 350",
        plates: "5 plateaux de 3 h 12",
        salePrice: "253,95 €",
        unitPrice: "25,39 €",
        costPrice: "126,97 €",
        costs: [
          {
            label: "Filament",
            amount: "14,40 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,59 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "4,46 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "1,02 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "1,60 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "22,40 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "82,50 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "12,50 €",
                minutes: "25 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "20,00 €",
                minutes: "40 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "25,00 €",
                minutes: "50 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "20,00 €",
                minutes: "20 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "1 410,23 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "423,07 €"
      }
    ],
    netProfit: "1 156,06 €",
    costPrice: "254,16 €",
    realMargin: "82 %",
    hourlyEarnings: "26,43 €/h",
    timeSpent: "43 h 44",
    prints: ["3 déc. : Gearbox MP7, 95 g d’ASA, réussie"],
    email: {
      to: "commandes@tactical-lyon.fr",
      subject: "Devis D-20261202-01 : Gearbox MP7 et silencieux",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Gearbox MP7 et silencieux. Il est valable jusqu’au 1 janv. 2027. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261202-01.pdf joint"
    },
    pdf: {
      clientName: "Boutique Tactical Lyon",
      clientAddress: "14 rue Paul-Bert, 69003 Lyon",
      issued:
        "Émis le 2 déc. 2026, valable jusqu’au 1 janv. 2027. Objet : Gearbox MP7 et silencieux.",
      totals: [
        {
          label: "Total HT",
          value: "1 410,23 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "423,07 €"
        },
        {
          label: "Solde à la livraison",
          value: "987,16 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261201-01": {
    quoteNumber: "D-20261201-01",
    status: "sent",
    clientName: "Airsoft Club des Monts d’Or",
    subject: "Canons courts pour le club",
    issuedOn: "1 déc.",
    validUntil: "31 déc. 2026",
    settingsChanged: false,
    stockWarning:
      "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en bobine.",
    cancelNote: null,
    issues:
      "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en bobine.",
    lines: [
      {
        name: "Canon court classique",
        quantity: "40",
        origin: "Produit du catalogue",
        fromCatalog: true,
        laborEdit: null,
        realMargin: "33 %",
        spool: "ABS Artillery turquoise",
        grams: "666 g",
        printer: "Voron 2.4 350",
        plates: "40 plateaux de 1 h 13",
        salePrice: "520,07 €",
        unitPrice: "13,00 €",
        costPrice: "348,45 €",
        costs: [
          {
            label: "Filament",
            amount: "12,59 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "1,94 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "13,56 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "2,44 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "4,86 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "68,06 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "245,00 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "100,00 €",
                minutes: "3 h 20",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "40,00 €",
                minutes: "1 h 20",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "60,00 €",
                minutes: "2 h",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "40,00 €",
                minutes: "40 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "520,07 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "156,02 €"
      }
    ],
    netProfit: "171,62 €",
    costPrice: "348,45 €",
    realMargin: "33 %",
    hourlyEarnings: "3,06 €/h",
    timeSpent: "56 h 07",
    prints: [],
    email: {
      to: "bureau@acmo-airsoft.fr",
      subject: "Devis D-20261201-01 : Canons courts pour le club",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Canons courts pour le club. Il est valable jusqu’au 31 déc. 2026. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261201-01.pdf joint"
    },
    pdf: {
      clientName: "Airsoft Club des Monts d’Or",
      clientAddress: "Chemin des Carrières, 69450 Saint-Cyr-au-Mont-d’Or",
      issued:
        "Émis le 1 déc. 2026, valable jusqu’au 31 déc. 2026. Objet : Canons courts pour le club.",
      totals: [
        {
          label: "Total HT",
          value: "520,07 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "156,02 €"
        },
        {
          label: "Solde à la livraison",
          value: "364,05 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261128-01": {
    quoteNumber: "D-20261128-01",
    status: "draft",
    clientName: "Thomas Rey",
    subject: "Support de lampe tactique",
    issuedOn: "28 nov.",
    validUntil: "28 déc. 2026",
    settingsChanged: false,
    stockWarning: null,
    cancelNote: null,
    issues: null,
    lines: [
      {
        name: "Support de lampe tactique",
        quantity: "2",
        origin: "Pièce ponctuelle",
        fromCatalog: false,
        laborEdit: [
          {
            title: "Une fois par lot",
            steps: [
              {
                id: "q-m0",
                label: "Design et réparation",
                minutes: "20 min",
                amount: "10,00 €"
              },
              {
                id: "q-m1",
                label: "Préparation dans le slicer",
                minutes: "10 min",
                amount: "5,00 €"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                id: "q-m2",
                label: "Lancement",
                minutes: "5 min",
                amount: "2,50 €"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                id: "q-m3",
                label: "Retrait et supports",
                minutes: "2 min",
                amount: "2,00 €"
              },
              {
                id: "q-m4",
                label: "Finition",
                minutes: "4 min",
                amount: "4,00 €"
              },
              {
                id: "q-m5",
                label: "Contrôle qualité",
                minutes: "1 min",
                amount: "2,00 €"
              }
            ]
          }
        ],
        realMargin: "55 %",
        spool: "PETG Prusament noir galaxie",
        grams: "76 g",
        printer: "Prusa MK4S",
        plates: "1 plateau de 2 h 24",
        salePrice: "71,28 €",
        unitPrice: "35,64 €",
        costPrice: "32,07 €",
        costs: [
          {
            label: "Filament",
            amount: "2,28 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,06 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "0,49 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "0,15 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "0,24 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "3,36 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "29,50 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Design et réparation",
                amount: "10,00 €",
                minutes: "20 min",
                rate: "30 €/h"
              },
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "2,50 €",
                minutes: "5 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "3,00 €",
                minutes: "6 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "4,00 €",
                minutes: "4 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "71,28 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "21,38 €"
      }
    ],
    netProfit: "39,20 €",
    costPrice: "32,07 €",
    realMargin: "55 %",
    hourlyEarnings: "12,19 €/h",
    timeSpent: "3 h 13",
    prints: [],
    email: {
      to: "thomas.rey@exemple.fr",
      subject: "Devis D-20261128-01 : Support de lampe tactique",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Support de lampe tactique. Il est valable jusqu’au 28 déc. 2026. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261128-01.pdf joint"
    },
    pdf: {
      clientName: "Thomas Rey",
      clientAddress: "3 place Carnot, 69002 Lyon",
      issued:
        "Émis le 28 nov. 2026, valable jusqu’au 28 déc. 2026. Objet : Support de lampe tactique.",
      totals: [
        {
          label: "Total HT",
          value: "71,28 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "21,38 €"
        },
        {
          label: "Solde à la livraison",
          value: "49,89 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261126-01": {
    quoteNumber: "D-20261126-01",
    status: "cancelled",
    clientName: "Airsoft Club des Monts d’Or",
    subject: "Canons courts pour le club, première version",
    issuedOn: "26 nov.",
    validUntil: "26 déc. 2026",
    settingsChanged: false,
    stockWarning: null,
    cancelNote: "Annulé le 1 déc. : remplacé par D-20261201-01.",
    issues: null,
    lines: [
      {
        name: "Canon court classique",
        quantity: "30",
        origin: "Produit du catalogue",
        fromCatalog: true,
        laborEdit: null,
        realMargin: "33 %",
        spool: "ABS Artillery turquoise",
        grams: "499 g",
        printer: "Voron 2.4 350",
        plates: "30 plateaux de 1 h 13",
        salePrice: "391,92 €",
        unitPrice: "13,06 €",
        costPrice: "262,59 €",
        costs: [
          {
            label: "Filament",
            amount: "9,44 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "1,45 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "10,17 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "1,83 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "3,65 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "51,04 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "185,00 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "75,00 €",
                minutes: "2 h 30",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "30,00 €",
                minutes: "1 h",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "45,00 €",
                minutes: "1 h 30",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "30,00 €",
                minutes: "30 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "391,92 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "117,58 €"
      }
    ],
    netProfit: "129,33 €",
    costPrice: "262,59 €",
    realMargin: "33 %",
    hourlyEarnings: "3,07 €/h",
    timeSpent: "42 h 07",
    prints: [],
    email: {
      to: "bureau@acmo-airsoft.fr",
      subject:
        "Devis D-20261126-01 : Canons courts pour le club, première version",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Canons courts pour le club, première version. Il est valable jusqu’au 26 déc. 2026. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261126-01.pdf joint"
    },
    pdf: {
      clientName: "Airsoft Club des Monts d’Or",
      clientAddress: "Chemin des Carrières, 69450 Saint-Cyr-au-Mont-d’Or",
      issued:
        "Émis le 26 nov. 2026, valable jusqu’au 26 déc. 2026. Objet : Canons courts pour le club, première version.",
      totals: [
        {
          label: "Total HT",
          value: "391,92 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "117,58 €"
        },
        {
          label: "Solde à la livraison",
          value: "274,34 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261120-01": {
    quoteNumber: "D-20261120-01",
    status: "accepted",
    clientName:
      "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
    subject: "Gearbox Vector et boîtiers de batterie",
    issuedOn: "20 nov.",
    validUntil: "20 déc. 2026",
    settingsChanged: false,
    stockWarning: null,
    cancelNote: null,
    issues: null,
    lines: [
      {
        name: "Gearbox Vector",
        quantity: "2",
        origin: "Produit du catalogue",
        fromCatalog: true,
        laborEdit: null,
        realMargin: "70 %",
        spool: "PETG Prusament gris",
        grams: "224 g",
        printer: "Voron 2.4 350",
        plates: "2 plateaux de 6 h 30",
        salePrice: "247,94 €",
        unitPrice: "123,97 €",
        costPrice: "74,38 €",
        costs: [
          {
            label: "Filament",
            amount: "6,72 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,47 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "3,63 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "0,57 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "1,30 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "18,20 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "43,50 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "7,50 €",
                minutes: "15 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "6,00 €",
                minutes: "12 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "15,00 €",
                minutes: "30 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "10,00 €",
                minutes: "10 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      },
      {
        name: "Boîtier de batterie",
        quantity: "6",
        origin: "Pièce ponctuelle",
        fromCatalog: false,
        laborEdit: null,
        realMargin: "45 %",
        spool: "PLA Sunlu blanc",
        grams: "324 g",
        printer: "Prusa MK4S",
        plates: "2 plateaux de 4 h 06",
        salePrice: "119,81 €",
        unitPrice: "19,97 €",
        costPrice: "65,90 €",
        costs: [
          {
            label: "Filament",
            amount: "5,50 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,20 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "1,67 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "0,23 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "0,82 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "11,48 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "61,00 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Design et réparation",
                amount: "15,00 €",
                minutes: "30 min",
                rate: "30 €/h"
              },
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "9,00 €",
                minutes: "18 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "15,00 €",
                minutes: "30 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "12,00 €",
                minutes: "12 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "367,75 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "110,32 €"
      }
    ],
    netProfit: "227,47 €",
    costPrice: "140,28 €",
    realMargin: "62 %",
    hourlyEarnings: "9,51 €/h",
    timeSpent: "23 h 55",
    prints: [],
    email: {
      to: "tresorerie@astla-paysdelarbresle.org",
      subject: "Devis D-20261120-01 : Gearbox Vector et boîtiers de batterie",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Gearbox Vector et boîtiers de batterie. Il est valable jusqu’au 20 déc. 2026. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261120-01.pdf joint"
    },
    pdf: {
      clientName:
        "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
      clientAddress: "2 allée du Stade, 69210 L’Arbresle",
      issued:
        "Émis le 20 nov. 2026, valable jusqu’au 20 déc. 2026. Objet : Gearbox Vector et boîtiers de batterie.",
      totals: [
        {
          label: "Total HT",
          value: "367,75 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "110,32 €"
        },
        {
          label: "Solde à la livraison",
          value: "257,42 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261114-01": {
    quoteNumber: "D-20261114-01",
    status: "declined",
    clientName: "Boutique Tactical Lyon",
    subject: "Silencieux, série de 25",
    issuedOn: "14 nov.",
    validUntil: "14 déc. 2026",
    settingsChanged: false,
    stockWarning: null,
    cancelNote: null,
    issues: null,
    lines: [
      {
        name: "Silencieux",
        quantity: "25",
        origin: "Produit du catalogue",
        fromCatalog: true,
        laborEdit: null,
        realMargin: "50 %",
        spool: "PETG Prusament noir galaxie",
        grams: "1 200 g",
        printer: "Voron 2.4 350",
        plates: "13 plateaux de 3 h 12",
        salePrice: "628,23 €",
        unitPrice: "25,13 €",
        costPrice: "314,11 €",
        costs: [
          {
            label: "Filament",
            amount: "35,99 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "1,53 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "11,61 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "2,59 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "4,16 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "58,24 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "200,00 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Préparation dans le slicer",
                amount: "5,00 €",
                minutes: "10 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "32,50 €",
                minutes: "1 h 05",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "50,00 €",
                minutes: "1 h 40",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "62,50 €",
                minutes: "2 h 05",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "50,00 €",
                minutes: "50 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "0 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "628,23 €",
    summaryLines: [
      {
        label: "Acompte de 30 %",
        value: "188,47 €"
      }
    ],
    netProfit: "314,11 €",
    costPrice: "314,11 €",
    realMargin: "50 %",
    hourlyEarnings: "6,62 €/h",
    timeSpent: "47 h 26",
    prints: [],
    email: {
      to: "commandes@tactical-lyon.fr",
      subject: "Devis D-20261114-01 : Silencieux, série de 25",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Silencieux, série de 25. Il est valable jusqu’au 14 déc. 2026. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261114-01.pdf joint"
    },
    pdf: {
      clientName: "Boutique Tactical Lyon",
      clientAddress: "14 rue Paul-Bert, 69003 Lyon",
      issued:
        "Émis le 14 nov. 2026, valable jusqu’au 14 déc. 2026. Objet : Silencieux, série de 25.",
      totals: [
        {
          label: "Total HT",
          value: "628,23 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "188,47 €"
        },
        {
          label: "Solde à la livraison",
          value: "439,76 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  },
  "D-20261110-01": {
    quoteNumber: "D-20261110-01",
    status: "sent",
    clientName: "Laura Petit",
    subject: "Pièce de rechange de mixeur",
    issuedOn: "10 nov.",
    validUntil: "10 déc. 2026",
    settingsChanged: false,
    stockWarning: null,
    cancelNote: null,
    issues: null,
    lines: [
      {
        name: "Engrenage de mixeur",
        quantity: "1",
        origin: "Pièce ponctuelle",
        fromCatalog: false,
        laborEdit: null,
        realMargin: "50 %",
        spool: "PETG Prusament gris",
        grams: "9 g",
        printer: "Prusa MK4S",
        plates: "1 plateau de 36 min",
        salePrice: "42,66 €",
        unitPrice: "42,66 €",
        costPrice: "21,33 €",
        costs: [
          {
            label: "Filament",
            amount: "0,27 €",
            chart: "chart-1"
          },
          {
            label: "Électricité",
            amount: "0,02 €",
            chart: "chart-3"
          },
          {
            label: "Usure machine",
            amount: "0,12 €",
            chart: "chart-2"
          },
          {
            label: "Échecs",
            amount: "0,02 €",
            chart: "chart-3"
          },
          {
            label: "Consommables",
            amount: "0,06 €",
            chart: "chart-4"
          },
          {
            label: "Frais fixes",
            amount: "0,84 €",
            chart: "chart-4"
          },
          {
            label: "Main-d’œuvre",
            amount: "23,50 €",
            chart: "chart-5"
          }
        ],
        laborGroups: [
          {
            title: "Une fois par lot",
            steps: [
              {
                label: "Design et réparation",
                amount: "12,50 €",
                minutes: "25 min",
                rate: "30 €/h"
              },
              {
                label: "Préparation dans le slicer",
                amount: "2,50 €",
                minutes: "5 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque plateau",
            steps: [
              {
                label: "Lancement",
                amount: "2,50 €",
                minutes: "5 min",
                rate: "30 €/h"
              }
            ]
          },
          {
            title: "À chaque pièce",
            steps: [
              {
                label: "Retrait et supports",
                amount: "1,50 €",
                minutes: "3 min",
                rate: "30 €/h"
              },
              {
                label: "Finition",
                amount: "2,50 €",
                minutes: "5 min",
                rate: "30 €/h"
              },
              {
                label: "Contrôle qualité",
                amount: "2,00 €",
                minutes: "2 min",
                rate: "60 €/h"
              }
            ]
          }
        ]
      }
    ],
    adjustments: {
      rushSurcharge: "20 %",
      discount: "0 %",
      deposit: "30 %",
      validity: "30 jours",
      leadTime: "10 jours ouvrés"
    },
    total: "51,19 €",
    summaryLines: [
      {
        label: "Sous-total des pièces",
        value: "42,66 €"
      },
      {
        label: "Urgence",
        value: "+ 20 %, soit 8,53 €"
      },
      {
        label: "Acompte de 30 %",
        value: "15,36 €"
      }
    ],
    netProfit: "29,86 €",
    costPrice: "21,33 €",
    realMargin: "58 %",
    hourlyEarnings: "23,89 €/h",
    timeSpent: "1 h 15",
    prints: [],
    email: {
      to: "laura.petit@exemple.fr",
      subject: "Devis D-20261110-01 : Pièce de rechange de mixeur",
      body: "Bonjour,\n\nVous trouverez ci-joint notre devis pour Pièce de rechange de mixeur. Il est valable jusqu’au 10 déc. 2026. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,",
      attachment: "D-20261110-01.pdf joint"
    },
    pdf: {
      clientName: "Laura Petit",
      clientAddress: "27 avenue Jean-Jaurès, 69007 Lyon",
      issued:
        "Émis le 10 nov. 2026, valable jusqu’au 10 déc. 2026. Objet : Pièce de rechange de mixeur.",
      totals: [
        {
          label: "Majoration urgence",
          value: "8,53 €"
        },
        {
          label: "Total HT",
          value: "51,19 €"
        },
        {
          label: "Acompte à la commande (30 %)",
          value: "15,36 €"
        },
        {
          label: "Solde à la livraison",
          value: "35,83 €"
        }
      ],
      terms:
        "Délai de réalisation : 10 jours ouvrés. Conditions de paiement : acompte à la commande, solde à la livraison. [Mentions légales de votre atelier]"
    },
    printForm: {
      spools: [
        "ASA Polymaker noir, 410 g",
        "PETG Prusament noir galaxie, 118 g"
      ],
      filamentUsed: "95 g"
    }
  }
}
