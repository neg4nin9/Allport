import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import WelcomeBanner from '../notifications/WelcomeBanner';
import GlobalSearch from '../GlobalSearch';
import { usePresence } from '../../hooks/usePresence';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLElement | null>(null);
  const { mounted: mobileBackdropMounted, exiting: mobileBackdropExiting } = usePresence(mobileMenuOpen, 180);
  const { pathname } = useLocation();
  const isDashboard = pathname === '/dashboard';
  const showFooter = pathname === '/ajustes';
  const openMobileMenu = useCallback(() => {
    mobileMenuTriggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMobileMenuOpen(true);
  }, []);
  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
    if (mobileMenuTriggerRef.current?.isConnected) mobileMenuTriggerRef.current.focus();
  }, []);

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

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) {
        closeMobileMenu();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, closeMobileMenu]);

  return (
    <div className="min-h-screen bg-surface-sunken text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text">
      {mobileBackdropMounted && (
        <div
          role="presentation"
          className={`fixed inset-0 z-30 bg-[#2C2824]/35 backdrop-blur-[2px] md:hidden ${
            mobileBackdropExiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
          }`}
          onClick={mobileBackdropExiting ? undefined : closeMobileMenu}
        />
      )}
      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onClose={closeMobileMenu}
      />
      <div className="pl-0 md:pl-64 flex flex-col min-h-screen">
        <Topbar
          onOpenMobileMenu={openMobileMenu}
          onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        />
        <main className="px-4 py-2 sm:px-2 sm:py-3 lg:px-6 lg:py-4 flex-1 max-w-7xl w-full mx-auto">
          {isDashboard && <WelcomeBanner />}
          <div key={pathname} className="route-enter">
            <Outlet />
          </div>
        </main>
        {showFooter && (
          <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
            <p className="text-ink-faint">
              Allport © {new Date().getFullYear()} — Gestión Clínica.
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
        )}
      </div>
      <GlobalSearch
        open={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
      />
    </div>
  );
}
