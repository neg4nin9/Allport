import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PatientsPage from './pages/patients/PatientsPage';
import PatientDetailPage from './pages/patients/PatientDetailPage';
import CalendarPage from './pages/calendar/CalendarPage';
import UsersPage from './pages/users/UsersPage';
import RemindersPage from './pages/reminders/RemindersPage';
import SettingsPage from './pages/settings/SettingsPage';
import PrivacyPage from './pages/legal/PrivacyPage';
import TermsPage from './pages/legal/TermsPage';
import CookiesPage from './pages/legal/CookiesPage';
import NotFoundPage from './pages/NotFoundPage';
import CookieBanner from './components/CookieBanner';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* La raíz redirige al dashboard; sin sesión, ProtectedRoute manda a /login */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route path="/login" element={<LoginPage />} />

          {/* Rutas legales públicas (sin sesión) */}
          <Route path="/privacidad" element={<PrivacyPage />} />
          <Route path="/terminos" element={<TermsPage />} />
          <Route path="/cookies" element={<CookiesPage />} />

          {/* Protected routes with layout shell */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/pacientes" element={<PatientsPage />} />
              <Route path="/pacientes/:id" element={<PatientDetailPage />} />
              <Route path="/calendario" element={<CalendarPage />} />
              <Route path="/recordatorios" element={<RemindersPage />} />
              <Route path="/equipo" element={<UsersPage />} />
              <Route path="/ajustes" element={<SettingsPage />} />
              <Route path="/sesiones" element={<div className="text-ink-muted">Sesiones SOAP — Próximamente</div>} />
              <Route path="/notas" element={<div className="text-ink-muted">Notas Rápidas — Próximamente</div>} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <CookieBanner />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
