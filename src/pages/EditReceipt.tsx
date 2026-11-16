import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Trash2 } from 'lucide-react'
import ReceiptForm from '../components/ReceiptForm'
import { deleteReceipt, fetchReceipt, saveReceipt, type Receipt } from '../lib/receipts'

export default function EditReceipt() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!id) return
    fetchReceipt(id)
      .then(setReceipt)
      .catch(() => setError('Kuittia ei löytynyt.'))
  }, [id])

  async function handleDelete() {
    if (!id || !window.confirm('Poistetaanko kuitti pysyvästi?')) return
    setDeleting(true)
    try {
      await deleteReceipt(id)
      navigate('/kuitit', { state: { message: 'Kuitti poistettu.' } })
    } catch (e) {
      setError(`Poisto epäonnistui: ${(e as Error).message}`)
      setDeleting(false)
    }
  }

  return (
    <section>
      <Link to="/kuitit" className="back-link">
        <ArrowLeft size={16} /> Kaikki ostokset
      </Link>
      <div className="page-head">
        <h1>Muokkaa ostosta</h1>
        {receipt && (
          <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
            <Trash2 size={18} /> Poista
          </button>
        )}
      </div>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {!receipt && !error && <p className="muted">Ladataan…</p>}

      {receipt && (
        <ReceiptForm
          initial={receipt}
          submitLabel="Tallenna muutokset"
          onSubmit={async (input) => {
            await saveReceipt(input, receipt.id)
            navigate('/kuitit', { state: { message: 'Muutokset tallennettu.' } })
          }}
        />
      )}
    </section>
  )
}
