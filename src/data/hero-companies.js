// Companies the homepage hero card cycles through (standalone Profit & Loss, ₹ crore).
// The first entry must match the static markup in index.html (shown without JS).
// rows follow the table order: revenue from operations, other income, total income,
// total expenses, profit before tax, tax expense, profit for the period;
// each row holds [latest year, year before, two years before].
// Figures are from the incoinfo portal (INR crore); CINs supplied by incoinfo.
export const heroCompanies = [
  {
    // Source: incoinfo portal, standalone P&L (same mapping as Zoho below). Losses use a minus sign;
    // no tax was charged in 2025 and 2024.
    name: 'Amazon Seller Services Private Limited',
    initials: 'AS',
    cin: 'U73100KA2010PTC053234',
    years: ['Mar 2026', 'Mar 2025', 'Mar 2024'],
    rows: [
      ['34,966.8', '30,138.6', '25,406.0'],
      ['607.3', '352.7', '186.8'],
      ['35,574.1', '30,491.3', '25,592.8'],
      ['35,802.6', '30,865.6', '29,062.3'],
      ['−228.5', '−374.3', '−3,469.5'],
      ['161.4', '–', '–'],
      ['−389.9', '−374.3', '−3,469.5'],
    ],
  },
  {
    // Source: incoinfo portal, standalone P&L. Total expenses = the portal's Expenses line,
    // which already includes interest and depreciation (total income - expenses = PBT).
    name: 'Zoho Corporation Private Limited',
    initials: 'ZC',
    cin: 'U40100TN2010PTC075961',
    years: ['Mar 2025', 'Mar 2024', 'Mar 2023'],
    rows: [
      ['9,002.0', '7,727.2', '6,834.2'],
      ['782.3', '618.9', '454.9'],
      ['9,784.3', '8,346.1', '7,289.1'],
      ['6,234.1', '4,899.3', '3,934.3'],
      ['3,550.2', '3,446.8', '3,354.7'],
      ['827.8', '647.8', '821.5'],
      ['2,722.4', '2,799.0', '2,533.2'],
    ],
  },
  {
    // Source: incoinfo portal, standalone P&L (same mapping as Zoho), INR crore.
    name: 'Serum Institute of India Private Limited',
    initials: 'SI',
    cin: 'U80903PN1984PTC032945',
    years: ['Mar 2026', 'Mar 2025', 'Mar 2024'],
    rows: [
      ['12,672.0', '9,715.0', '9,549.0'],
      ['2,103.0', '1,139.0', '1,527.0'],
      ['14,775.0', '10,854.0', '11,076.0'],
      ['7,480.0', '6,190.0', '5,658.0'],
      ['7,295.0', '4,664.0', '5,418.0'],
      ['1,587.0', '34.0', '1,140.0'],
      ['5,708.0', '4,630.0', '4,278.0'],
    ],
  },
  {
    // Source: incoinfo portal, standalone P&L (same mapping as Zoho), INR crore.
    name: 'Toyota Kirloskar Motor Private Limited',
    initials: 'TK',
    cin: 'U34101KA1997PTC022858',
    years: ['Mar 2026', 'Mar 2025', 'Mar 2024'],
    rows: [
      ['70,415.9', '64,865.3', '55,866.0'],
      ['477.9', '677.2', '577.7'],
      ['70,893.8', '65,542.5', '56,443.7'],
      ['63,677.7', '57,937.2', '50,026.3'],
      ['7,216.1', '7,605.3', '6,417.4'],
      ['1,984.6', '1,932.3', '1,630.3'],
      ['5,231.5', '5,673.0', '4,787.0'],
    ],
  },
]
