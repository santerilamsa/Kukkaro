import { HashRouter, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/useAuth'
import Layout from './components/Layout'
import { supabaseConfigured } from './lib/supabase'
import AddReceipt from './pages/AddReceipt'
import EditReceipt from './pages/EditReceipt'
import Login from './pages/Login'
import Placeholder from './pages/Placeholder'
import QuickAdd from './pages/QuickAdd'
import Receipts from './pages/Receipts'
import Settings from './pages/Settings'

function AppRoutes() {
  const { session, loading } = useAuth()

  if (!supabaseConfigured) {
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <h1>Supabasea ei ole määritetty</h1>
          <p>
            Kopioi <code>.env.example</code> tiedostoksi <code>.env</code> ja täytä projektin tiedot.
          </p>
        </div>
      </div>
    )
  }

  if (loading) return <p className="center muted">Ladataan…</p>
  if (!session) return <Login />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          index
          element={<Placeholder title="Etusivu" text="Kuukauden menot ja säästöt tulevat tähän." />}
        />
        <Route path="kuitit" element={<Receipts />} />
        <Route path="kuitit/:id" element={<EditReceipt />} />
        <Route path="lisaa" element={<AddReceipt />} />
        <Route path="lisaa-yksi" element={<QuickAdd />} />
        <Route
          path="kuukaudet"
          element={<Placeholder title="Kuukausiyhteenveto" text="Menot kuukausittain tulevat tähän." />}
        />
        <Route
          path="saastot"
          element={<Placeholder title="Säästöt" text="Alennuksista syntyneet säästöt tulevat tähän." />}
        />
        <Route
          path="tuoteryhmat"
          element={<Placeholder title="Tuoteryhmät" text="Menot tuoteryhmittäin tulevat tähän." />}
        />
        <Route path="asetukset" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Sivua ei löytynyt" text="Valitse sivu valikosta." />} />
      </Route>
    </Routes>
  )
}

// HashRouter toimii sellaisenaan myös myöhemmin Capacitor-mobiilisovelluksessa.
function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </AuthProvider>
  )
}

export default App
