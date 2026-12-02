import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#2C2824] antialiased selection:bg-[#DDE6DE] selection:text-[#2E4739]">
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
          <Outlet />
        </main>
      </div>
    </div>
  );
}
