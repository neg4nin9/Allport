import { NavLink } from 'react-router-dom';
import {
  type LucideIcon,
  LayoutDashboard,
  Users,
  CalendarDays,
  UsersRound,
  BellRing,
  FileBarChart,
  ShieldCheck,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pacientes', label: 'Pacientes', icon: Users },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/recordatorios', label: 'Notificaciones', icon: BellRing },
  { to: '/reportes', label: 'Reportes', icon: FileBarChart },
  { to: '/equipo', label: 'Equipo', icon: UsersRound, adminOnly: true },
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
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-[#243D2F] px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-brand-border bg-[#243D2F] text-[#C9D9CB]">
            <img src="/brainstem-logo.svg" alt="Logo" className="h-5 w-5 opacity-80 invert" />
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-sm font-semibold tracking-[0.2em] text-[#EFF4F0]">
              ALLPORT
            </span>
            <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#7FA88E]">
              Clínica &amp; Terapia
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú lateral"
          className="rounded-md p-1.5 text-[#7FA88E] transition-colors hover:bg-[#243D2F] hover:text-[#EFF4F0] active:bg-[#1E3328] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9D9CB]/40 md:hidden"
        >
          <X className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.18em] text-[#7FA88E]">
          Consulta
        </p>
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
                    <span className="absolute -left-2 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-success-border" />
                  )}
                  <Icon
                    className={`h-4 w-4 flex-shrink-0 transition-colors ${
                      isActive ? 'text-[#C9D9CB]' : 'text-[#7FA88E] group-hover:text-[#C9D9CB]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Footer / Settings */}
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
                <span className="absolute -left-2 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-success-border" />
              )}
              <Settings
                className={`h-4 w-4 flex-shrink-0 transition-colors ${
                  isActive ? 'text-[#C9D9CB]' : 'text-[#7FA88E] group-hover:text-[#C9D9CB]'
                }`}
                strokeWidth={1.75}
              />
              <span>Ajustes</span>
            </>
          )}
        </NavLink>
      </div>
    </aside>
  );
}
