import { supabaseConfigured } from './lib/supabase'

function App() {
  return (
    <main className="app">
      <h1>Ostostenseuranta</h1>
      {supabaseConfigured ? (
        <p>Yhteys Supabaseen on määritetty.</p>
      ) : (
        <p>
          Supabasea ei ole vielä määritetty. Kopioi <code>.env.example</code>{' '}
          tiedostoksi <code>.env</code> ja täytä projektin tiedot.
        </p>
      )}
    </main>
  )
}

export default App
