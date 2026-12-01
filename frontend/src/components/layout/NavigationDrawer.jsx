import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import {
  X,
  LayoutDashboard,
  History,
  Code2,
  LogOut,
  ChevronRight,
  LogIn,
  Settings
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const NavigationDrawer = ({ isOpen, onClose, onOpenLogoutModal, backendReady }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  // Manage mount/unmount and CSS transition state for smooth slide-in and slide-out
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const drawerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const rAF = requestAnimationFrame(() => {
        setIsVisible(true);
      });
      return () => cancelAnimationFrame(rAF);
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 300); // 300ms matches duration-300
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Prevent background scrolling while drawer is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!shouldRender || typeof document === 'undefined') return null;

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const menuItems = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: LayoutDashboard,
      description: 'Metrics, quality trends & stats',
    },
    {
      name: 'Analysis History',
      path: '/history',
      icon: History,
      description: 'View and manage saved analyses',
    },
    {
      name: 'Analyze Code',
      path: '/analyzer',
      icon: Code2,
      description: 'Python editor & AST inspector',
    },
    {
      name: 'Settings',
      path: '/settings',
      icon: Settings,
      description: 'Profile, security & preferences',
    },
  ];

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleLogoutClick = () => {
    onClose();
    if (onOpenLogoutModal) {
      onOpenLogoutModal();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Navigation Menu"
      onClick={handleBackdropClick}
      className={`fixed inset-0 z-[9990] bg-black/70 backdrop-blur-sm transition-opacity duration-300 ease-in-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Drawer Container (slides in/out from left) */}
      <aside
        ref={drawerRef}
        className={`fixed inset-y-0 left-0 z-[9995] w-full max-w-[300px] sm:max-w-xs bg-dark-900 border-r border-dark-700/80 shadow-2xl shadow-black/95 flex flex-col h-full transform transition-transform duration-300 ease-out select-none ${
          isVisible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="p-4 border-b border-dark-800 bg-dark-850/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Python Code Analyzer Logo"
              className="w-8 h-8 object-contain drop-shadow-[0_2px_6px_rgba(16,185,129,0.2)] select-none pointer-events-none"
            />
            <div>
              <span className="text-sm font-bold tracking-tight text-white block leading-tight">
                Python Code Analyzer
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-medium">
                Developer Console
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dark-800 border border-transparent hover:border-dark-700/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Section: MAIN MENU */}
          <div>
            <div className="px-3 pb-2 text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Main Menu</span>
            </div>

            <nav className="space-y-1" aria-label="Main Navigation">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path || (item.path === '/analyzer' && location.pathname === '/');

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onClose}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group ${
                      isActive
                        ? 'bg-emerald-500/15 border border-emerald-500/40 text-white shadow-sm shadow-emerald-950/40'
                        : 'border border-transparent text-slate-300 hover:text-white hover:bg-dark-850/80 hover:border-dark-750/60'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-dark-850 text-slate-400 group-hover:text-emerald-400 border border-dark-700/80 group-hover:border-emerald-500/20'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0 text-left">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-semibold truncate ${
                            isActive ? 'text-emerald-400' : 'text-slate-200 group-hover:text-white'
                          }`}
                        >
                          {item.name}
                        </span>
                        {isActive && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {item.description}
                      </p>
                    </div>

                    {!isActive && (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 group-hover:translate-x-0.5 transition-all" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Section: ACCOUNT */}
          <div>
            <div className="px-3 pb-2 text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Account</span>
            </div>

            {isAuthenticated && user ? (
              <div className="space-y-2">
                {/* Combined Account Card */}
                <div className="p-3 rounded-xl bg-dark-850/90 border border-dark-750/80 flex items-center gap-3 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-forest-900 border border-forest-500/40 text-emerald-400 flex items-center justify-center text-sm font-bold shadow-md shadow-forest-950/60 shrink-0">
                    {getInitials(user.display_name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate leading-tight">
                      {user.display_name || 'Developer'}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                      {user.email || 'developer@workspace.local'}
                    </p>
                  </div>
                </div>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  className="flex items-center gap-2.5 w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-rose-300 bg-dark-850/90 hover:bg-rose-950/30 border border-dark-700/80 hover:border-rose-800/60 transition-all cursor-pointer group shadow-sm"
                >
                  <div className="p-1.5 rounded-lg bg-dark-800 text-slate-400 group-hover:text-rose-400 border border-dark-700/80 group-hover:border-rose-800/50 transition-colors">
                    <LogOut className="w-3.5 h-3.5" />
                  </div>
                  <span className="flex-1 text-left">Log Out</span>
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-dark-850/90 border border-dark-750/80 space-y-2">
                <p className="text-xs text-slate-300">Not signed in</p>
                <Link
                  to="/login"
                  onClick={onClose}
                  className="inline-flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-all shadow-md shadow-emerald-950/40"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-3.5 border-t border-dark-800 bg-dark-850/90 text-center">
          <p className="text-[11px] font-mono text-slate-400">
            AST-Powered Analysis <span className="text-emerald-400 mx-1">•</span> v1.0
          </p>
        </div>
      </aside>
    </div>,
    document.body
  );
};

export default NavigationDrawer;
