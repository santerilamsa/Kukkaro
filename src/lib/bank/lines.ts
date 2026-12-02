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
