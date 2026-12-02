import { keywordFits } from '../lib/bank/rules'
import type { SavedTransaction } from '../lib/bank/bankData'

type Props = {
  keyword: string
  category: string
  transaction: SavedTransaction
  /** Montako tallennettua tapahtumaa sääntö koskisi */
  matchCount: number
  saving: boolean
  error?: string
  done?: string
  onChange: (keyword: string) => void
  onSave: () => void
  onClose: () => void
}

/** Kysyy, koskeeko juuri tehty korjaus jatkossa kaikkia samanlaisia tapahtumia. */
export default function RuleOffer(props: Props) {
  const { keyword, category, transaction, matchCount, saving, error, done } = props

  if (done) {
    return (
      <div className="rule-offer" role="status">
        <p>{done}</p>
        <div className="quick-actions">
          <button type="button" className="btn" onClick={props.onClose}>
            Sulje
          </button>
        </div>
      </div>
    )
  }

  const fits = keywordFits(keyword, transaction)
  return (
    <form
      className="rule-offer"
      onSubmit={(e) => {
        e.preventDefault()
        if (fits && !saving) props.onSave()
      }}
    >
      <label className="field">
        <span>Käytä aina kategoriaa {category}, kun saaja tai viesti sisältää</span>
        <input value={keyword} disabled={saving} onChange={(e) => props.onChange(e.target.value)} />
      </label>
      <p className="muted">
        {fits
          ? `Koskee tallennettuja tapahtumia (${matchCount} kpl) ja tulevia tuonteja. Käsin muuhun kategoriaan korjatut säilyvät.`
          : 'Hakusanan pitää löytyä kokonaisina sanoina tämän tapahtuman saajasta tai viestistä.'}
      </p>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <div className="quick-actions">
        <button type="submit" className="btn btn-primary" disabled={!fits || saving}>
          {saving ? 'Tallennetaan…' : 'Tallenna sääntö'}
        </button>
        <button type="button" className="btn" disabled={saving} onClick={props.onClose}>
          Vain tämä
        </button>
      </div>
    </form>
  )
}
