import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, LayoutDashboard, History, Code2, Settings } from 'lucide-react';
import LogoutConfirmModal from '../common/LogoutConfirmModal';
import NavigationDrawer from './NavigationDrawer';

export const AppHeader = ({ backendReady, onOpenHistory }) => {
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);
  const location = useLocation();

  const getPageIndicator = (pathname) => {
    if (pathname === '/dashboard' || pathname.startsWith('/dashboard')) {
      return { icon: LayoutDashboard, label: 'Dashboard' };
    }
    if (pathname === '/history' || pathname.startsWith('/history')) {
      return { icon: History, label: 'History' };
    }
    if (pathname === '/settings' || pathname.startsWith('/settings')) {
      return { icon: Settings, label: 'Settings' };
    }
    if (pathname === '/' || pathname === '/analyzer' || pathname.startsWith('/analyzer')) {
      return { icon: Code2, label: 'Analyzer' };
    }
    return null;
  };

  const pageIndicator = getPageIndicator(location.pathname);
  const PageIcon = pageIndicator?.icon;

  return (
    <header className="border-b border-dark-700/60 bg-dark-900/80 backdrop-blur-md sticky top-0 z-50 px-4 lg:px-8 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 w-full">
        {/* Left section: Hamburger Menu + Logo + Product Name + Version Badge + Subtitle */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* Hamburger Menu Icon */}
          <button
            type="button"
            onClick={() => setIsNavDrawerOpen(true)}
            aria-label="Open navigation menu"
            title="Open navigation menu"
            className="ml-1 sm:ml-1.5 p-2 rounded-xl bg-dark-850 hover:bg-dark-800 active:bg-dark-750 border border-dark-700/80 text-slate-300 hover:text-emerald-400 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Python Code Analyzer Brand Logo (Non-clickable) */}
          <div className="shrink-0 flex items-center select-none" aria-hidden="true">
            <img
              src="/logo.png"
              alt="Python Code Analyzer Logo"
              className="w-9 h-9 object-contain drop-shadow-[0_2px_8px_rgba(16,185,129,0.25)] pointer-events-none"
            />
          </div>

          {/* Product Name, Badge & Subtitle */}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap select-none">
                Python Code Analyzer
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap shrink-0">
                v1.0
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate hidden md:block">
              Static analysis and code-quality insights without execution
            </p>
          </div>
        </div>

        {/* Right section: Display-only Current Page Indicator */}
        {pageIndicator && (
          <div
            className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-dark-850 border border-dark-700/80 shadow-xs shrink-0 select-none pointer-events-none"
            aria-label={`Current page: ${pageIndicator.label}`}
          >
            <PageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-xs font-mono font-medium text-slate-200">
              {pageIndicator.label}
            </span>
          </div>
        )}
      </div>

      {/* Navigation Drawer */}
      <NavigationDrawer
        isOpen={isNavDrawerOpen}
        onClose={() => setIsNavDrawerOpen(false)}
        onOpenLogoutModal={() => setIsLogoutModalOpen(true)}
        backendReady={backendReady}
      />

      {/* Logout Confirmation Dialog */}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
      />
    </header>
  );
};

export default AppHeader;
