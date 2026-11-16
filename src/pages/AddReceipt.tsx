import { useNavigate } from 'react-router'
import ReceiptForm from '../components/ReceiptForm'
import { saveReceipt } from '../lib/receipts'

export default function AddReceipt() {
  const navigate = useNavigate()

  return (
    <section>
      <h1>Lisää kuitti</h1>
      <p className="muted">Kirjaa kuitin tuotteet käsin. Kuvasta lukeminen tulee myöhemmin.</p>
      <ReceiptForm
        submitLabel="Tallenna kuitti"
        onSubmit={async (input) => {
          await saveReceipt(input)
          navigate('/kuitit', { state: { message: 'Kuitti tallennettu.' } })
        }}
      />
    </section>
  )
}
