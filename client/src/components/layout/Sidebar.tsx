import { Link, NavLink } from 'react-router-dom';
import { type Icon as PhosphorIcon, SquaresFourIcon as SquaresFour, UsersIcon as Users, CalendarDotsIcon as CalendarDots, UsersThreeIcon as UsersThree, BellRingingIcon as BellRinging, ChartBarIcon as ChartBar, ShieldCheckIcon as ShieldCheck, GearIcon as Gear, XIcon as X } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: PhosphorIcon;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: SquaresFour },
  { to: '/pacientes', label: 'Pacientes', icon: Users },
  { to: '/calendario', label: 'Calendario', icon: CalendarDots },
  { to: '/notificaciones', label: 'Notificaciones', icon: BellRinging },
  { to: '/reportes', label: 'Reportes', icon: ChartBar },
  { to: '/equipo', label: 'Equipo', icon: UsersThree, adminOnly: true },
  { to: '/auditoria', label: 'Auditoría', icon: ShieldCheck, adminOnly: true },
];

interface SidebarProps {
  mobileMenuOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ mobileMenuOpen = false, onClose }: SidebarProps) {
  const { user } = useAuth();
  const visibleNavItems = navItems.filter(
    (item) => !item.adminOnly || user?.role === 'admin',
  );

  return (
    <aside
      aria-label="Navegación principal"
      className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#2E4739] text-[#C9D9CB] border-r border-[#243D2F] shadow-xl md:shadow-none transform transition-transform duration-200 ease-out md:translate-x-0 md:w-64 md:z-30 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex h-16 items-center justify-between border-b border-[#243D2F] px-5">
        <Link
          to="/dashboard"
          onClick={() => onClose?.()}
          className="flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9D9CB]/40"
        >
          <div className="flex shrink-0 items-center justify-center rounded-md text-[#C9D9CB]">
            <img src="/brainstem-logo.svg" alt="Logo" className="h-9 w-9 opacity-80 invert" />
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-sm font-semibold tracking-[0.2em] text-[#EFF4F0]">
              ALLPORT
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú lateral"
          className="rounded-md p-1.5 text-[#7FA88E] transition-colors hover:bg-[#243D2F] hover:text-[#EFF4F0] active:bg-[#1E3328] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9D9CB]/40 md:hidden"
        >
          <X className="h-5 w-5" weight="regular" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5">
        <div className="space-y-1">
          {visibleNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => onClose?.()}
              className={({ isActive }: { isActive: boolean }) =>
                `group relative flex items-center gap-3 rounded-md border px-3 py-2.5 text-[13px] tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9D9CB]/40 ${
                  isActive
                    ? 'border-brand-border bg-[#243D2F] font-semibold text-[#EFF4F0]'
                    : 'border-transparent font-medium text-[#A8C9B4] hover:border-transparent hover:bg-[#243D2F] hover:text-[#EFF4F0] active:bg-[#1E3328]'
                }`
              }
            >
              {({ isActive }: { isActive: boolean }) => (
                <>
                  {isActive && (
                    <span className="fade-enter absolute -left-2 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-success-border" />
                  )}
                  <Icon
                    className={`h-4 w-4 flex-shrink-0 transition-colors ${
                      isActive ? 'text-[#C9D9CB]' : 'text-[#7FA88E] group-hover:text-[#C9D9CB]'
                    }`}
                    weight="regular"
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="border-t border-[#243D2F] px-3 py-3">
        <NavLink
          to="/ajustes"
          onClick={() => onClose?.()}
          className={({ isActive }: { isActive: boolean }) =>
            `group relative flex items-center gap-3 rounded-md border px-3 py-2.5 text-[13px] tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9D9CB]/40 ${
              isActive
                ? 'border-brand-border bg-[#243D2F] font-semibold text-[#EFF4F0]'
                : 'border-transparent font-medium text-[#A8C9B4] hover:border-transparent hover:bg-[#243D2F] hover:text-[#EFF4F0] active:bg-[#1E3328]'
            }`
          }
        >
          {({ isActive }: { isActive: boolean }) => (
            <>
              {isActive && (
                <span className="fade-enter absolute -left-2 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-success-border" />
              )}
              <Gear
                className={`h-4 w-4 flex-shrink-0 transition-colors ${
                  isActive ? 'text-[#C9D9CB]' : 'text-[#7FA88E] group-hover:text-[#C9D9CB]'
                }`}
                weight="regular"
              />
              <span>Ajustes</span>
            </>
          )}
        </NavLink>
      </div>
    </aside>
  );
}
