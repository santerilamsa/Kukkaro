import { fetchCategories, fetchMonthlyBudget, fetchReceipts } from './receipts'

/** Suomalaisen Excelin CSV: puolipiste erottimena, desimaalipilkku, BOM ääkkösten vuoksi. */
const cell = (v: string | number | null) => {
  if (v === null) return ''
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v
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

const stamp = () => new Date().toISOString().slice(0, 10)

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
  download(`ostokset-${stamp()}.csv`, csv, 'text/csv;charset=utf-8')
  return rows.length
}

/** Täysi varmuuskopio JSON-muodossa (kuitit, rivit, tuoteryhmät, budjetti). */
export async function exportJson(): Promise<number> {
  const [receipts, categories, budget] = await Promise.all([
    fetchReceipts(),
    fetchCategories(),
    fetchMonthlyBudget().catch(() => null),
  ])
  const backup = { exported_at: new Date().toISOString(), monthly_budget: budget, categories, receipts }
  download(`ostostenseuranta-varmuuskopio-${stamp()}.json`, JSON.stringify(backup, null, 2), 'application/json')
  return receipts.length
}
