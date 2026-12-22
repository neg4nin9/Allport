import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import CookieBanner from './components/CookieBanner';
import { LoadingStatus } from './components/ui/Loading';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const PatientsPage = lazy(() => import('./pages/patients/PatientsPage'));
const PatientDetailPage = lazy(() => import('./pages/patients/PatientDetailPage'));
const CalendarPage = lazy(() => import('./pages/calendar/CalendarPage'));
const UsersPage = lazy(() => import('./pages/users/UsersPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));
const AuditPage = lazy(() => import('./pages/AuditPage'));
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/legal/TermsPage'));
const CookiesPage = lazy(() => import('./pages/legal/CookiesPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <LoadingStatus
              label="Cargando..."
              className="min-h-screen bg-surface-sunken"
            />
          }
        >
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
                <Route path="/notificaciones" element={<NotificationsPage />} />
                <Route path="/reportes" element={<ReportsPage />} />
                <Route path="/equipo" element={<UsersPage />} />
                <Route path="/auditoria" element={<AuditPage />} />
                <Route path="/perfil" element={<ProfilePage />} />
                <Route path="/ajustes" element={<SettingsPage />} />
                <Route path="/sesiones" element={<div className="text-ink-muted">Sesiones SOAP — Próximamente</div>} />
                <Route path="/notas" element={<div className="text-ink-muted">Notas rápidas — Próximamente</div>} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <CookieBanner />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
