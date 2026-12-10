import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/layout/Layout'
import Login from './pages/Login'
import PageEnConstruction from './pages/PageEnConstruction'
import Salles from './pages/Salles'
import Niveaux from './pages/Niveaux'
import Modules from './pages/Modules'
import Filieres from './pages/Filieres'
import Groupes from './pages/Groupes'
import Creneaux from './pages/Creneaux'
import Evenements from './pages/Evenements'
import EdtListe from './pages/EdtListe'
import EdtPage from './pages/EdtPage'
import Utilisateurs from './pages/Utilisateurs'
import Reservations from './pages/Reservations'
import Demandes from './pages/Demandes'
import Notifications from './pages/Notifications'
import Historique from './pages/Historique'
import Conflits from './pages/Conflits'
import TableauDeBord from './pages/TableauDeBord'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            {/* Pages communes aux deux rôles */}
            <Route path="/" element={<TableauDeBord />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/edt" element={<EdtListe />} />
            <Route path="/edt/:id" element={<EdtPage />} />
            <Route path="/salles" element={<Salles />} />
            <Route path="/reservations" element={<Reservations />} />
            <Route path="/demandes" element={<Demandes />} />

            {/* Pages réservées à l'admin */}
            <Route
              element={
                <ProtectedRoute roles={['admin']}>
                  <Outlet />
                </ProtectedRoute>
              }
            >
              <Route path="/creneaux" element={<Creneaux />} />
              <Route path="/evenements" element={<Evenements />} />
              <Route path="/conflits" element={<Conflits />} />
              <Route path="/niveaux" element={<Niveaux />} />
              <Route path="/filieres" element={<Filieres />} />
              <Route path="/groupes" element={<Groupes />} />
              <Route path="/modules" element={<Modules />} />
              <Route path="/utilisateurs" element={<Utilisateurs />} />
              <Route path="/historique" element={<Historique />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}