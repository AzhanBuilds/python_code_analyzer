import React, { useState, useEffect } from 'react';
import {
  User,
  Lock,
  Palette,
  Sliders,
  FileSearch,
  UserCheck,
  Settings as SettingsIcon,
  ChevronRight,
} from 'lucide-react';
import AppHeader from '../layout/AppHeader';
import ProfileSection from './sections/ProfileSection';
import SecuritySection from './sections/SecuritySection';
import AppearanceSection from './sections/AppearanceSection';
import EditorPreferencesSection from './sections/EditorPreferencesSection';
import AnalysisPreferencesSection from './sections/AnalysisPreferencesSection';
import AccountSection from './sections/AccountSection';
import LogoutConfirmModal from '../common/LogoutConfirmModal';
import { useToast } from '../../context/ToastContext';
import { usePreferences } from '../../context/PreferencesContext';

export const SettingsPage = () => {
  const [activeTab, setActiveTab] = useState('profile');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const { toast } = useToast();
  const { refreshPreferences } = usePreferences();

  useEffect(() => {
    if (typeof refreshPreferences === 'function') {
      refreshPreferences();
    }
  }, [refreshPreferences]);

  const handleToast = (message, type = 'info') => {
    if (toast && typeof toast[type] === 'function') {
      toast[type](message);
    }
  };

  const navItems = [
    {
      id: 'profile',
      label: 'Profile',
      description: 'Personal details & email',
      icon: User,
    },
    {
      id: 'security',
      label: 'Security',
      description: 'Password & account security',
      icon: Lock,
    },
    {
      id: 'appearance',
      label: 'Appearance',
      description: 'Theme & workspace styling',
      icon: Palette,
    },
    {
      id: 'editor',
      label: 'Editor Preferences',
      description: 'Editor appearance & behavior',
      icon: Sliders,
    },
    {
      id: 'analysis',
      label: 'Analysis Preferences',
      description: 'History, results & filename',
      icon: FileSearch,
    },
    {
      id: 'account',
      label: 'Account',
      description: 'Sessions & account management',
      icon: UserCheck,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-dark-950 text-slate-100 font-sans dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200 selection:bg-teal-700 selection:text-white">
      <AppHeader backendReady={true} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Page Title & Breadcrumb Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <SettingsIcon className="w-4 h-4" />
            </span>
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              Workspace Configuration
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Settings & Preferences
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Customize your profile, account security, workspace appearance, editor settings, and analysis preferences.
          </p>
        </div>

        {/* Mobile Horizontal Tabs */}
        <div className="lg:hidden mb-6 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-2 p-1.5 bg-dark-900 border border-dark-750/80 rounded-2xl w-max min-w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-pressed={isActive}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-950/40'
                      : 'text-slate-400 hover:text-white hover:bg-dark-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop 2-Column Layout (Sidebar + Content Panel) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Settings Sidebar Navigation (4 cols) */}
          <aside className="hidden lg:block lg:col-span-4 p-3 bg-dark-900 border border-dark-750/80 rounded-2xl shadow-sm space-y-1.5 sticky top-20">
            <div className="px-3 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
              Configuration Sections
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-pressed={isActive}
                  className={`w-full flex items-center justify-between p-3 rounded-xl text-left transition-all cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    isActive
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-dark-850/80 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-emerald-500 text-dark-950 font-bold'
                          : 'bg-dark-800 text-slate-400 group-hover:text-emerald-400 group-hover:bg-dark-750'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${isActive ? 'text-white' : 'text-slate-300'}`}>
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {item.description}
                      </div>
                    </div>
                  </div>

                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      isActive ? 'text-emerald-400 translate-x-0.5' : 'text-slate-600 group-hover:text-slate-400'
                    }`}
                  />
                </button>
              );
            })}
          </aside>

          {/* Right Content Panel (8 cols) */}
          <section className="lg:col-span-8">
            {activeTab === 'profile' && <ProfileSection onToast={handleToast} />}
            {activeTab === 'security' && <SecuritySection onToast={handleToast} />}
            {activeTab === 'appearance' && <AppearanceSection onToast={handleToast} />}
            {activeTab === 'editor' && <EditorPreferencesSection onToast={handleToast} />}
            {activeTab === 'analysis' && <AnalysisPreferencesSection onToast={handleToast} />}
            {activeTab === 'account' && (
              <AccountSection
                onToast={handleToast}
                onOpenLogoutModal={() => setIsLogoutModalOpen(true)}
              />
            )}
          </section>
        </div>
      </main>

      {/* Global Logout Dialog */}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
      />
    </div>
  );
};

export default SettingsPage;

