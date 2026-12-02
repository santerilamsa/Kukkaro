import { fetchBankBackup } from './bank/bankData'
import { todayIso } from './format'
import { fetchCategories, fetchMonthlyBudget, fetchReceipts } from './receipts'
import {
  categoryBreakdown,
  flattenItems,
  monthTitle,
  receiptsInMonth,
  savingsRate,
  storeSummaries,
  totalsOf,
  type MonthKey,
} from './stats'

/** Suomalaisen Excelin CSV: puolipiste erottimena, desimaalipilkku, BOM ääkkösten vuoksi. */
const cell = (v: string | number | null) => {
  if (v === null) return ''
  // Näillä merkeillä alkavan tekstin Excel tulkitsisi kaavaksi: heittomerkki pitää sen tekstinä.
  // Luvut jätetään ennalleen, jotta ne pysyvät laskettavina.
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v.replace(/^[=+\-@\t\r]/, "'$&")
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Yksi rivi per tuote: sopii Exceliin. */
export async function exportCsv(): Promise<number> {
  const [receipts, categories] = await Promise.all([fetchReceipts(), fetchCategories()])
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const header = ['Päivä', 'Kauppa', 'Tyyppi', 'Tuote', 'Tuoteryhmä', 'Määrä', 'Hinta €', 'Alennus €', 'Alennus %', 'Kuitin summa €']
  const rows = receipts.flatMap((r) =>
    r.receipt_items.map((i) =>
      [
        r.purchased_on,
        r.store,
        r.kind === 'single' ? 'Yksittäinen' : 'Kuitti',
        i.name,
        i.category_id ? (names.get(i.category_id) ?? null) : null,
        i.quantity,
        i.price,
        i.discount_amount,
        i.discount_percent,
        r.total,
      ]
        .map(cell)
        .join(';'),
    ),
  )
  const csv = '﻿' + [header.join(';'), ...rows].join('\r\n')
  download(`ostokset-${todayIso()}.csv`, csv, 'text/csv;charset=utf-8')
  return rows.length
}

/** Täysi varmuuskopio JSON-muodossa (kuitit, rivit, tuoteryhmät, budjetti ja tiliotetiedot). */
export async function exportJson(): Promise<number> {
  const [receipts, categories, budget, bank] = await Promise.all([
    fetchReceipts(),
    fetchCategories(),
    fetchMonthlyBudget().catch(() => null),
    // Virhettä ei niellä: vajaa tiedosto ei saa näyttää täydeltä varmuuskopiolta
    fetchBankBackup(),
  ])
  const backup = { exported_at: new Date().toISOString(), monthly_budget: budget, categories, receipts, ...bank }
  download(`ostostenseuranta-varmuuskopio-${todayIso()}.json`, JSON.stringify(backup, null, 2), 'application/json')
  return receipts.length
}

/* ---------- Excel (.xlsx) kuukaudelta ---------- */

const MONEY = '#,##0.00 "€"'
const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
const money = (value: number) => ({ value, type: Number, format: MONEY })
// UTC-keskiyö: kirjasto laskee Excelin päivän UTC-ajasta, muuten päivä siirtyisi taaksepäin
const dateCell = (iso: string) => ({
  value: new Date(`${iso}T00:00:00Z`),
  type: Date,
  format: 'dd.mm.yyyy',
})

/** Yhden kuukauden tiedot Excel-tiedostoksi: yhteenveto, tuoteryhmät, kaupat ja kaikki tuoterivit. */
export async function exportMonthXlsx(month: MonthKey): Promise<number> {
  const [all, categories, budget, { default: writeExcelFile }] = await Promise.all([
    fetchReceipts(),
    fetchCategories(),
    fetchMonthlyBudget().catch(() => null),
    import('write-excel-file/browser'),
  ])
  const receipts = receiptsInMonth(all, month).sort((a, b) => a.purchased_on.localeCompare(b.purchased_on))
  const totals = totalsOf(receipts)
  const names = new Map(categories.map((c) => [c.id, c.name]))

  const summary = [
    [bold('Kuukausi'), monthTitle(month)],
    [bold('Kuitteja ja ostoksia'), totals.count],
    [bold('Menot'), money(totals.spent)],
    [bold('Säästöt alennuksilla'), money(totals.saved)],
    [bold('Säästöprosentti'), { value: savingsRate(totals) / 100, type: Number, format: '0 %' }],
    ...(budget !== null
      ? [
          [bold('Kuukausibudjetti'), money(budget)],
          [bold('Budjettia jäljellä'), money(Math.round((budget - totals.spent) * 100) / 100)],
        ]
      : []),
  ]

  const categorySheet = [
    [bold('Tuoteryhmä'), bold('Menot'), bold('Säästöt'), bold('Tuotteita')],
    ...categoryBreakdown(receipts, categories).map((c) => [c.name, money(c.spent), money(c.saved), c.items]),
  ]

  const storeSheet = [
    [bold('Kauppa'), bold('Käyntejä'), bold('Menot'), bold('Säästöt')],
    ...storeSummaries(receipts).map((s) => [s.name, s.count, money(s.spent), money(s.saved)]),
  ]

  const itemSheet = [
    [bold('Päivä'), bold('Kauppa'), bold('Tuote'), bold('Tuoteryhmä'), bold('Määrä'), bold('Hinta'), bold('Alennus'), bold('Alennus %')],
    ...flattenItems(receipts).map((i) => [
      dateCell(i.date),
      i.store ?? '',
      i.name,
      i.categoryId ? (names.get(i.categoryId) ?? '') : '',
      i.quantity,
      money(i.price),
      money(i.discount),
      i.percent ?? '',
    ]),
  ]

  const file = writeExcelFile([
    { sheet: 'Yhteenveto', data: summary, columns: [{ width: 24 }, { width: 22 }] },
    { sheet: 'Tuoteryhmät', data: categorySheet, columns: [{ width: 26 }, { width: 14 }, { width: 14 }, { width: 12 }], stickyRowsCount: 1 },
    { sheet: 'Kaupat', data: storeSheet, columns: [{ width: 26 }, { width: 12 }, { width: 14 }, { width: 14 }], stickyRowsCount: 1 },
    {
      sheet: 'Tuotteet',
      data: itemSheet,
      columns: [{ width: 12 }, { width: 20 }, { width: 36 }, { width: 22 }, { width: 9 }, { width: 12 }, { width: 12 }, { width: 11 }],
      stickyRowsCount: 1,
    },
  ] as Parameters<typeof writeExcelFile>[0])
  await file.toFile(`ostokset-${month}.xlsx`)
  return itemSheet.length - 1
}
