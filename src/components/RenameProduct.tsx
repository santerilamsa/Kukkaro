import { useState, type FormEvent } from 'react'
import { Pencil } from 'lucide-react'
import { renameItems } from '../lib/receipts'
import { productNameError } from '../lib/validate'

type Props = {
  name: string
  /** Muiden tuotteiden nimet, joihin uusi nimi yhdistäisi tämän */
  otherNames: string[]
  /** Kaikki tämän tuotteen rivit */
  itemIds: string[]
  /** Kutsutaan, kun nimi on vaihdettu; saa uuden nimen */
  onRenamed: (name: string) => void
}

/** Tuotteen nimen vaihto: päivittää nimen kaikkiin tuotteen ostoihin. */
export default function RenameProduct({ name, otherNames, itemIds, onRenamed }: Props) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clean = value.trim().replace(/\s+/g, ' ')
  const merges = otherNames.find((n) => n.toLocaleLowerCase('fi') === clean.toLocaleLowerCase('fi'))

  function start() {
    setValue(name)
    setError(null)
    setOpen(true)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = productNameError(value)
    if (problem) return setError(problem)
    if (clean === name) return setOpen(false)
    setBusy(true)
    setError(null)
    try {
      await renameItems(itemIds, clean)
      setOpen(false)
      onRenamed(clean)
    } catch (err) {
      setError(`Nimen vaihto epäonnistui: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button type="button" className="btn" onClick={start}>
        <Pencil size={16} aria-hidden="true" /> Vaihda nimi
      </button>
    )
  }

  return (
    <form className="card rename-form" onSubmit={submit}>
      <div className="budget-input-row rename-row">
        <label className="field">
          <span>Tuotteen nimi</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={120} autoFocus />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Tallenna
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => setOpen(false)}>
          Peruuta
        </button>
      </div>
      <p className="muted hint">
        Nimi vaihtuu kaikissa {itemIds.length} ostossa.
        {merges && ` Tuote "${merges}" on jo olemassa, joten ostot yhdistetään siihen.`}
      </p>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
