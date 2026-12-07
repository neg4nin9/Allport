import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import WelcomeBanner from '../notifications/WelcomeBanner';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="px-4 py-6 sm:px-6 sm:py-7 lg:px-10 lg:py-8 flex-1 max-w-7xl w-full mx-auto">
          <WelcomeBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
