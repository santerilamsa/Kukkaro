import { describe, expect, it } from 'vitest'
import { parseInline, parseMarkdown } from './markdown'

describe('raportin markdown', () => {
  it('erottaa lihavoinnin ja koodin', () => {
    expect(parseInline('**Lyhyesti:** ajo `abc-1` valmis')).toEqual([
      { text: 'Lyhyesti:', style: 'bold' },
      { text: ' ajo ' },
      { text: 'abc-1', style: 'code' },
      { text: ' valmis' },
    ])
  })

  it('jäsentää otsikot, kappaleet ja luettelot, myös jatkorivit', () => {
    const blocks = parseMarkdown('## Otsikko\n\nEka rivi\ntoka rivi\n- yksi\n  jatkuu\n- kaksi\n1. kolme')
    expect(blocks).toEqual([
      { type: 'heading', content: [{ text: 'Otsikko' }] },
      { type: 'paragraph', content: [{ text: 'Eka rivi toka rivi' }] },
      { type: 'list', ordered: false, items: [[{ text: 'yksi jatkuu' }], [{ text: 'kaksi' }]] },
      { type: 'list', ordered: true, items: [[{ text: 'kolme' }]] },
    ])
  })

  it('jäsentää taulukon', () => {
    expect(parseMarkdown('| Saaja | Summa |\n|---|--:|\n| ZZ | 5,00 |\nperään')).toEqual([
      {
        type: 'table',
        header: [[{ text: 'Saaja' }], [{ text: 'Summa' }]],
        rows: [[[{ text: 'ZZ' }], [{ text: '5,00' }]]],
      },
      { type: 'paragraph', content: [{ text: 'perään' }] },
    ])
  })

  it('jättää HTML:n ja linkit pelkäksi tekstiksi', () => {
    const text = '<img src=x onerror=alert(1)> [klikkaa](javascript:alert(1))'
    expect(parseMarkdown(text)).toEqual([{ type: 'paragraph', content: [{ text }] }])
  })

  it('ei kaadu tyhjään eikä keskeneräiseen tekstiin', () => {
    expect(parseMarkdown('')).toEqual([])
    expect(parseMarkdown('| yksinäinen rivi |')).toHaveLength(1)
    expect(parseInline('****')).toEqual([{ text: '****' }])
  })
})
