/*
 * Viikkoraporttien markdownin jäsennys. Tukee vain sen, mitä raportit käyttävät: otsikot, luettelot,
 * taulukot, kappaleet, lihavoinnin ja koodin. Raportin kirjoittaa tekoäly ulkopuolisen datan
 * (saajien nimet) pohjalta, joten tulos on pelkkää tekstiä rakenteessa: HTML:ää ja linkkejä ei tulkita.
 */

export type Inline = { text: string; style?: 'bold' | 'code' }

export type Block =
  | { type: 'heading'; content: Inline[] }
  | { type: 'paragraph'; content: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] }

export function parseInline(text: string): Inline[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
    .filter(Boolean)
    .map((part) => {
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return { text: part.slice(2, -2), style: 'bold' }
      if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return { text: part.slice(1, -1), style: 'code' }
      return { text: part }
    })
}

const HEADING = /^#{1,6}\s+(.*)$/
const BULLET = /^\s*[-*]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
const ROW = /^\s*\|(.*)\|\s*$/
/** Taulukon otsikon alla oleva viivarivi, esim. |---|:--:| */
const DIVIDER = /^[\s|:-]+$/

const cells = (line: string) => line.match(ROW)![1].split('|').map((c) => parseInline(c.trim()))

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  // Keskeneräinen kappale tai luettelokohta, johon seuraava rivi voi liittyä
  let open: { text: string; commit: (text: string) => void } | null = null
  const close = () => {
    open?.commit(open.text)
    open = null
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const heading = line.match(HEADING)
    const bullet = line.match(BULLET)
    const item = bullet ?? line.match(NUMBERED)

    if (!line.trim()) {
      close()
    } else if (heading) {
      close()
      blocks.push({ type: 'heading', content: parseInline(heading[1]) })
    } else if (ROW.test(line) && ROW.test(lines[i + 1] ?? '') && DIVIDER.test(lines[i + 1])) {
      close()
      const table: Block = { type: 'table', header: cells(line), rows: [] }
      for (i += 2; i < lines.length && ROW.test(lines[i]); i++) table.rows.push(cells(lines[i]))
      i--
      blocks.push(table)
    } else if (item) {
      close()
      const ordered = !bullet
      let list = blocks.at(-1)
      if (list?.type !== 'list' || list.ordered !== ordered) {
        list = { type: 'list', ordered, items: [] }
        blocks.push(list)
      }
      const { items } = list
      open = { text: item[1], commit: (text) => items.push(parseInline(text)) }
    } else if (open) {
      open.text += ` ${line.trim()}`
    } else {
      open = { text: line.trim(), commit: (text) => blocks.push({ type: 'paragraph', content: parseInline(text) }) }
    }
  }
  close()
  return blocks
}
