import { signOut, useAuth } from '../auth/useAuth'

export default function Settings() {
  const { session } = useAuth()

  return (
    <section>
      <h1>Asetukset</h1>
      <div className="card">
        <p className="muted">Kirjautuneena</p>
        <p>
          <strong>{session?.user.email}</strong>
        </p>
        <button type="button" className="btn" onClick={signOut}>
          Kirjaudu ulos
        </button>
      </div>
      <p className="muted">Tuoteryhmien muokkaus tulee tähän myöhemmin.</p>
    </section>
  )
}
