
import React from 'react';
import { View, StoreSettings } from '../types';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Receipt, 
  Package, 
  TrendingUp, 
  Settings as SettingsIcon, 
  ClipboardList,
  Crown,
  Lock
} from 'lucide-react';

interface SidebarProps {
  activeView: View;
  onViewChange: (view: View) => void;
  settings: StoreSettings;
  t: any;
  isAdminLoggedIn: boolean;
  onLoginClick: () => void;
  onLogoutClick: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  activeView, 
  onViewChange, 
  settings, 
  t,
  isAdminLoggedIn,
  onLoginClick,
  onLogoutClick
}) => {
  // Use translations for menu items
  const menuItems = [
    { id: 'dashboard' as View, label: t.dashboard, icon: LayoutDashboard },
    { id: 'cashier' as View, label: t.cashier, icon: ShoppingCart },
    { id: 'history' as View, label: t.history, icon: Receipt },
  ];

  if (isAdminLoggedIn || settings.showInventoryToCashier) {
    menuItems.push({ id: 'inventory' as View, label: t.inventory, icon: Package });
  }

  if (isAdminLoggedIn || settings.showSalesTrafficToCashier) {
    menuItems.push({ id: 'sales_traffic' as View, label: t.sales_traffic, icon: TrendingUp });
  }

  if (isAdminLoggedIn) {
    menuItems.push(
      { id: 'settings' as View, label: t.settings, icon: SettingsIcon },
      { id: 'security' as View, label: t.security || 'Keamanan & Akses', icon: Lock },
      { id: 'activity_log' as View, label: t.activity_log, icon: ClipboardList }
    );
  }

  return (
    <aside className="w-20 md:w-64 bg-white border-r border-slate-200 flex flex-col h-screen sticky top-0">
      <div className="p-6 border-b border-slate-100 flex items-center gap-3">
        <div className="w-10 h-10 overflow-hidden flex-shrink-0 flex items-center justify-center">
          {settings.logoUrl ? (
            <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="50" cy="50" r="48" fill="#3b82f6"/>
                <rect x="25" y="40" width="50" height="40" rx="4" fill="white" stroke="#1e3a8a" strokeWidth="4"/>
                <rect x="32" y="48" width="36" height="18" rx="2" fill="#93c5fd"/>
                <path d="M40 30V40H60V30H40Z" fill="white" stroke="#1e3a8a" strokeWidth="3"/>
                <path d="M65 45L75 55L92 32" stroke="#22c55e" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          )}
        </div>
        <div className="hidden md:block overflow-hidden">
          <p className="font-bold text-lg tracking-tight truncate leading-tight">{settings.appName || 'KasirPro'}</p>
          <span className="text-blue-600 text-[10px] font-black uppercase tracking-widest">{settings.phone}</span>
        </div>
      </div>
      
      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${
                activeView === item.id
                  ? 'bg-blue-50 text-blue-700 shadow-sm'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="hidden md:block font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100">
        {isAdminLoggedIn ? (
          <div className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-center justify-between gap-2.5 transition-all">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center shrink-0">
                <Crown className="w-4 h-4 text-amber-500" />
              </div>
              <div className="hidden md:block overflow-hidden">
                <p className="text-xs font-bold text-slate-800 leading-tight truncate">Admin (Aktif)</p>
                <p className="text-[10px] text-slate-500 leading-none mt-0.5">Owner Mode</p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLogoutClick();
              }}
              className="hidden md:block px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-black rounded-lg transition-all active:scale-95 shrink-0"
              title="Keluar Mode Admin"
            >
              Keluar
            </button>
            {/* Small mobile exit button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLogoutClick();
              }}
              className="md:hidden w-7 h-7 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg flex items-center justify-center transition-all active:scale-95 shrink-0"
              title="Keluar"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onLoginClick}
            className="w-full text-left bg-slate-50 hover:bg-slate-100/80 active:scale-98 rounded-xl p-3 flex items-center gap-3 transition-all border border-transparent hover:border-slate-200"
          >
            <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-slate-500" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <p className="text-xs font-bold text-slate-800 leading-tight">Masuk Admin</p>
              <p className="text-[10px] text-slate-500 leading-none mt-0.5">Login Pemilik</p>
            </div>
          </button>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
