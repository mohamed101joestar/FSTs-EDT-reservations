import { useAuth } from '../context/AuthContext'
import DashboardAdmin from '../components/dashboard/DashboardAdmin'
import DashboardEnseignant from '../components/dashboard/DashboardEnseignant'

export default function TableauDeBord() {
  const { user } = useAuth()
  return user.role === 'admin' ? <DashboardAdmin /> : <DashboardEnseignant />
}