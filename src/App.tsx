import { HashRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Placeholder from './pages/Placeholder'

// HashRouter toimii sellaisenaan myös myöhemmin Capacitor-mobiilisovelluksessa.
function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route
            index
            element={<Placeholder title="Yhteenveto" text="Kuukauden menot ja säästöt tulevat tähän." />}
          />
          <Route
            path="kuitit"
            element={<Placeholder title="Kuitit" text="Tallennetut kuitit tulevat tähän." />}
          />
          <Route
            path="lisaa"
            element={<Placeholder title="Lisää kuitti" text="Kuvan lataus ja käsin kirjaus tulevat tähän." />}
          />
          <Route
            path="asetukset"
            element={<Placeholder title="Asetukset" text="Tuoteryhmät ja tili tulevat tähän." />}
          />
          <Route path="*" element={<Placeholder title="Sivua ei löytynyt" text="Valitse sivu valikosta." />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default App
