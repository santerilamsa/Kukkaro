import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { extractLines } from './pdfText'
import { parseSPankki } from './spankki'

type Text = [x: number, y: number, text: string]

/** Pienin kelvollinen PDF: yksi sivu per tekstilista. Tekstit ovat Latin-1-merkkejä. */
function makePdf(pages: Text[][]): Uint8Array {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ]
  pages.forEach((texts, i) => {
    const stream = texts.map(([x, y, t]) => `BT /F1 9 Tf ${x} ${y} Td (${t}) Tj ET`).join('\n')
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    )
  })
  let body = '%PDF-1.4\n'
  const offsets = objects.map((o, i) => {
    const offset = body.length
    body += `${i + 1} 0 obj\n${o}\nendobj\n`
    return offset
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  body += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Uint8Array.from(body, (c) => c.charCodeAt(0))
}

describe('extractLines', () => {
  it('lukee sarakkeisiin sijoitellun tiliotteen jäsentimen ymmärtämiksi riveiksi', async () => {
    const lines = await extractLines(
      pdfjs,
      makePdf([
        [
          [40, 800, 'KIRJAUSPÄIVÄ 02.11.26'],
          [300, 800, 'SALDO 30.10.26 2 000,00+'],
          [500, 780, '1 234,56-'],
          [40, 780, '261102390000000001'],
          [150, 780, '0211'],
          [200, 780, 'KAUPPA ESIMERKKI'],
          [460, 780, '1'],
          [150, 768, '0211 TILISIIRTO'],
        ],
        [
          [40, 800, 'KIRJAUSPÄIVÄ 03.11.26'],
          [40, 780, '261103390000000002 0311 TOINEN 2 5,00-'],
        ],
      ]),
    )

    expect(lines[0]).toBe('KIRJAUSPÄIVÄ 02.11.26 SALDO 30.10.26 2 000,00+')
    const { transactions, opening } = parseSPankki(lines)
    expect(opening?.amount).toBe(2000)
    expect(transactions.map((t) => [t.counterparty, t.amount, t.type])).toEqual([
      ['KAUPPA ESIMERKKI', -1234.56, 'TILISIIRTO'],
      ['TOINEN', -5, null],
    ])
  })
})
