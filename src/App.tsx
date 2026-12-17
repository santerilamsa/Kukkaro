import { HashRouter, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/useAuth'
import Layout from './components/Layout'
import { supabaseConfigured } from './lib/supabase'
import AddReceipt from './pages/AddReceipt'
import BankImport from './pages/BankImport'
import BankMonth from './pages/BankMonth'
import Categories from './pages/Categories'
import EditReceipt from './pages/EditReceipt'
import Home from './pages/Home'
import Login from './pages/Login'
import MealPlans from './pages/MealPlans'
import MonthSummary from './pages/MonthSummary'
import NewPassword from './pages/NewPassword'
import Placeholder from './pages/Placeholder'
import Prices from './pages/Prices'
import ProductPrice from './pages/ProductPrice'
import QuickAdd from './pages/QuickAdd'
import Receipts from './pages/Receipts'
import Reports from './pages/Reports'
import Savings from './pages/Savings'
import Settings from './pages/Settings'
import StoreDetail from './pages/StoreDetail'
import Stores from './pages/Stores'

function AppRoutes() {
  const { session, loading, recovery } = useAuth()

  if (!supabaseConfigured) {
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <h1>Supabasea ei ole määritetty</h1>
          <p>
            Lisää tiedostoon <code>.env</code> muuttujat <code>VITE_SUPABASE_URL</code> ja{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>.
          </p>
        </div>
      </div>
    )
  }

  if (loading) return <p className="center muted">Ladataan…</p>
  if (!session) return <Login />
  if (recovery) return <NewPassword />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="kuitit" element={<Receipts />} />
        <Route path="kuitit/:id" element={<EditReceipt />} />
        <Route path="lisaa" element={<AddReceipt />} />
        <Route path="lisaa-yksi" element={<QuickAdd />} />
        <Route path="kuukaudet" element={<MonthSummary />} />
        <Route path="kaupat" element={<Stores />} />
        <Route path="kaupat/:kauppa" element={<StoreDetail />} />
        <Route path="hinnat" element={<Prices />} />
        <Route path="hinnat/:tuote" element={<ProductPrice />} />
        <Route path="saastot" element={<Savings />} />
        <Route path="tuoteryhmat" element={<Categories />} />
        <Route path="tiliote" element={<BankMonth />} />
        <Route path="tiliote/tuonti" element={<BankImport />} />
        <Route path="ateriat" element={<MealPlans />} />
        <Route path="raportit" element={<Reports />} />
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
