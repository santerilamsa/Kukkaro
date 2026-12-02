/** PDF:n tekstipala ja sen sijainti sivulla (y kasvaa ylöspäin, kuten PDF:ssä). */
export type TextPiece = { text: string; x: number; y: number }

/** Yhden sivun tekstipalat riveiksi: ylhäältä alas, rivin sisällä vasemmalta oikealle. */
export function piecesToLines(pieces: TextPiece[], tolerance = 2): string[] {
  const rows: { y: number; pieces: TextPiece[] }[] = []
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    if (!piece.text.trim()) continue
    const row = rows.at(-1)
    if (row && row.y - piece.y <= tolerance) row.pieces.push(piece)
    else rows.push({ y: piece.y, pieces: [piece] })
  }
  return rows.map((row) =>
    row.pieces
      .sort((a, b) => a.x - b.x)
      .map((p) => p.text.trim())
      .join(' '),
  )
}

/** Merkkirivi sivujen välissä, jotta jäsennin tietää sivun vaihtuneen */
export const PAGE_BREAK = '<<SIVUNVAIHTO>>'

/** Tapahtumien rakennerivit, joita ei koskaan tulkita alatunnisteeksi */
const STRUCTURE = /^\d{18} |^\d{4} |^KIRJAUSPÄIVÄ|SALDO|\*{4}/

const shape = (line: string) => line.replace(/\d+/g, '#')

/** Montako riviä kahden sivun lopussa on samoja (numerot saavat erota, esim. sivunumero) */
function sharedTail(a: string[], b: string[]) {
  let n = 0
  while (n < a.length && n < b.length) {
    const line = a[a.length - 1 - n]
    if (STRUCTURE.test(line) || shape(line) !== shape(b[b.length - 1 - n])) break
    n++
  }
  return n
}

/**
 * Yhdistää sivujen rivit: sivuilla toistuvat alatunnisteet poistetaan, ettei niiden
 * teksti päädy sivun viimeisen tapahtuman viestiin, ja sivujen väliin merkitään vaihto.
 */
export function joinPages(pages: string[][]): string[] {
  return pages.flatMap((page, i) => {
    const footer = Math.max(0, ...pages.map((other, j) => (i === j ? 0 : sharedTail(page, other))))
    const body = page.slice(0, page.length - footer)
    return i === 0 ? body : [PAGE_BREAK, ...body]
  })
}
