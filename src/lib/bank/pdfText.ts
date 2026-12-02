import type * as PdfJs from 'pdfjs-dist'
import { joinPages, piecesToLines, type TextPiece } from './lines'

/** Kaikkien sivujen tekstirivit järjestyksessä. */
export async function extractLines(pdfjs: typeof PdfJs, data: Uint8Array): Promise<string[]> {
  const task = pdfjs.getDocument({ data })
  try {
    const pdf = await task.promise
    const pages: string[][] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent()
      const pieces: TextPiece[] = []
      for (const item of content.items) {
        if ('str' in item) pieces.push({ text: item.str, x: item.transform[4], y: item.transform[5] })
      }
      pages.push(piecesToLines(pieces))
    }
    return joinPages(pages)
  } finally {
    await task.destroy()
  }
}

/**
 * Lukee PDF-tiedoston selaimessa; mitään ei lähetetä palvelimelle.
 * Kirjasto ladataan vasta tässä. "legacy"-versio toimii myös vanhemmissa iPhoneissa.
 */
export async function readPdfLines(file: Blob): Promise<string[]> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return extractLines(pdfjs, new Uint8Array(await file.arrayBuffer()))
}
