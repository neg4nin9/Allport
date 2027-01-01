import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LoadingStatus } from './ui/Loading';

export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingStatus
        label="Verificando sesión…"
        spinnerSize="xl"
        className="min-h-screen flex-col bg-surface-sunken"
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <div className="fade-enter"><Outlet /></div>;
}
