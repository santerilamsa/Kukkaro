import { formatEur } from '../lib/format'

/** Summa kaupan hyllyhinnan tapaan: isot eurot, pienet sentit. Teksti on sama kuin formatEur. */
export default function ShelfPrice({ value }: { value: number }) {
  const text = formatEur(value)
  const comma = text.lastIndexOf(',')
  return (
    <>
      {text.slice(0, comma)}
      <span className="shelf-cents">{text.slice(comma, comma + 3)}</span>
      <span className="shelf-currency">{text.slice(comma + 3)}</span>
    </>
  )
}
