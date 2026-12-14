import { useStaffEvents } from '../../auth/useStaffEvents';
import { setSession } from '../../auth/session';
import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Briefcase, Map, MapPin, ShieldAlert, Users, Contact2, TrendingUp, MessageSquare, Megaphone, Package, Navigation, FileText, Database, Star, HardHat } from 'lucide-react';

export default function Layout({ children }: { children: ReactNode }) {
  useStaffEvents();
  const location = useLocation();
  
  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Master Calendar', path: '/calendar', icon: CalendarDays },
    { name: 'Live Support Chat', path: '/chat', icon: MessageSquare },
    { name: 'Customers', path: '/customers', icon: Contact2 },
    { name: 'Callbacks & Warranty', path: '/callbacks', icon: ShieldAlert },
    { name: 'Inspections', path: '/inspections', icon: ShieldAlert },
    { name: 'Bait stations & devices', path: '/devices', icon: ShieldAlert },
    { name: 'Commercial accounts', path: '/commercial', icon: ShieldAlert },
    { name: 'Job cost review', path: '/profitability', icon: ShieldAlert },
    { name: 'Recurring exceptions', path: '/recurring', icon: ShieldAlert },
    { name: 'Product catalog', path: '/catalog', icon: ShieldAlert },
    { name: 'Property playbooks', path: '/playbooks', icon: FileText },
    { name: 'Safety checklists', path: '/safety', icon: HardHat },
    { name: 'Dispatch Board', path: '/dispatch', icon: CalendarDays },
    { name: 'Live Tech Map', path: '/dispatch/live', icon: Navigation },
    { name: 'Territory Map', path: '/map', icon: Map },
    { name: 'Territories', path: '/sales/territories', icon: MapPin },
    { name: 'Do Not Knock', path: '/sales/dnk', icon: ShieldAlert },
    { name: 'Marketing Campaigns', path: '/marketing', icon: Megaphone },
    { name: 'Inventory & EPA', path: '/inventory', icon: Package },
    { name: 'Financials', path: '/finance', icon: TrendingUp },
    { name: 'Quotes', path: '/finance/quotes', icon: FileText },
    { name: 'ERP Sync', path: '/finance/erp-sync', icon: Database },
    { name: 'Labor Analytics', path: '/analytics/labor', icon: TrendingUp },
    { name: 'NPS Satisfaction', path: '/analytics/nps', icon: Star },
    { name: 'Report Export', path: '/analytics/reports', icon: TrendingUp },
    { name: 'Time Tracking', path: '/dispatch/time', icon: CalendarDays },
    { name: 'HR & Staff', path: '/hr', icon: Users },
    { name: 'All Jobs', path: '/jobs', icon: Briefcase },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 h-full overflow-y-auto bg-slate-900 text-slate-300 flex flex-col">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-white tracking-tight">CRM Admin</h1>
        </div>
        <nav className="flex-1 px-4 pb-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                  isActive ? 'bg-slate-800 text-white font-medium' : 'hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <Icon size={20} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white border-b border-gray-200 h-16 shrink-0 flex items-center justify-between px-8 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-800">
            {navItems.find(i => i.path === location.pathname)?.name || 'Admin Portal'}
          </h2>
          <button onClick={() => setSession()} className="text-sm underline">Sign out</button>
        </header>
        <div className="flex-1 p-8 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
