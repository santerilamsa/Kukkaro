import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { extractLines } from './pdfText'
import { parseSPankki } from './spankki'
import { makePdf } from './testPdf'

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
