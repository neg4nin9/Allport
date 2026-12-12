import { useEffect, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import WelcomeBanner from '../notifications/WelcomeBanner';
import GlobalSearch from '../GlobalSearch';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const { pathname } = useLocation();
  const isDashboard = pathname === '/dashboard';

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setGlobalSearchOpen(true);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-surface-sunken text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text">
      {/* Mobile overlay backdrop */}
      {mobileMenuOpen && (
        <div
          role="presentation"
          className="fixed inset-0 z-30 bg-[#2C2824]/35 backdrop-blur-[2px] transition-opacity md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
      <div className="pl-0 md:pl-64 flex flex-col min-h-screen">
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        />
        <main className="px-4 py-6 sm:px-6 sm:py-7 lg:px-10 lg:py-8 flex-1 max-w-7xl w-full mx-auto">
          {isDashboard && <WelcomeBanner />}
          <Outlet />
        </main>
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
            <p className="text-ink-faint">
              Allport © {new Date().getFullYear()} — Plataforma de Gestión Clínica.
            </p>
            <nav aria-label="Enlaces legales" className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <Link
                to="/privacidad"
                className="rounded transition-colors hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                Privacidad
              </Link>
              <Link
                to="/terminos"
                className="rounded transition-colors hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                Términos
              </Link>
              <Link
                to="/cookies"
                className="rounded transition-colors hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                Cookies
              </Link>
            </nav>
          </div>
        </footer>
      </div>
      <GlobalSearch
        open={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
      />
    </div>
  );
}
