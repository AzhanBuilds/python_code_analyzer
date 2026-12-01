import React from 'react';
import { Palette, Moon, Sun, Laptop, Check } from 'lucide-react';
import { usePreferences } from '../../../context/PreferencesContext';

export const AppearanceSection = ({ onToast }) => {
  const { theme, updateTheme } = usePreferences();

  const handleSelectTheme = (themeKey) => {
    updateTheme(themeKey);
    if (onToast) {
      const label = themeKey === 'dark' ? 'Dark' : themeKey === 'light' ? 'Light' : 'System Default';
      onToast(`Applied ${label} theme.`, 'success');
    }
  };

  const themes = [
    {
      key: 'dark',
      name: 'Dark Theme',
      badge: 'Recommended',
      description: 'A sleek, dark workspace with emerald accents for comfortable coding.',
      icon: Moon,
      previewBg: 'bg-[#070b0e] border-[#1e293b]',
      editorBg: 'bg-[#0f171f]',
      textSample: 'text-emerald-400',
    },
    {
      key: 'light',
      name: 'Light Theme',
      badge: 'High Visibility',
      description: 'A clean, bright workspace with clear contrast and readable syntax highlighting.',
      icon: Sun,
      previewBg: 'bg-[#E5EAEF] border-[#C5D0DB]',
      editorBg: 'bg-[#F5F7F9]',
      textSample: 'text-teal-700',
    },
    {
      key: 'system',
      name: 'System Default',
      badge: 'Automatic',
      description: "Automatically matches your device's light or dark appearance.",
      icon: Laptop,
      previewBg: 'bg-gradient-to-r from-[#070b0e] via-slate-700 to-slate-200 border-slate-600',
      editorBg: 'bg-[#0f171f]/80',
      textSample: 'text-emerald-400',
    },
  ];

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 pb-5 border-b border-dark-800">
        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <Palette className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
            Appearance & Theme
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Customize your workspace appearance with your preferred theme.
          </p>
        </div>
      </div>

      {/* Theme Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        {themes.map((item) => {
          const isSelected = theme === item.key;
          const Icon = item.icon;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectTheme(item.key)}
              aria-pressed={isSelected}
              className={`p-4 rounded-2xl border text-left flex flex-col justify-between h-full transition-all cursor-pointer relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isSelected
                  ? 'bg-emerald-500/10 border-emerald-500/70 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/40'
                  : 'bg-dark-850/60 border-dark-750/70 hover:border-dark-700 hover:bg-dark-800'
              }`}
            >
              <div className="flex-1 flex flex-col">
                {/* Visual Preview Box */}
                <div
                  data-theme-preview={item.key}
                  className={`w-full h-24 rounded-xl border p-2.5 mb-3.5 flex flex-col justify-between shrink-0 ${item.previewBg}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-500/80" />
                      <span className="w-2 h-2 rounded-full bg-amber-400/80" />
                      <span className="w-2 h-2 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="text-[9px] font-mono opacity-60">app.py</span>
                  </div>

                  <div className={`p-2 rounded-lg preview-editor-box ${item.editorBg} text-[10px] font-mono`}>
                    <span className={item.textSample}>def analyze():</span>
                    <span className="text-slate-400 text-[9px] block ml-2">return ast.parse()</span>
                  </div>
                </div>

                {/* Card Title & Icon */}
                <div className="flex items-center justify-between gap-1.5 min-h-[28px] mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span className="text-sm font-bold text-white whitespace-nowrap truncate">{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-dark-750 text-slate-400 border border-dark-700 shrink-0 whitespace-nowrap">
                      {item.badge}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {/* Selected indicator */}
              <div className="mt-4 pt-3 border-t border-dark-750/60 flex items-center justify-between text-xs font-mono">
                {isSelected ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Active Theme</span>
                  </span>
                ) : (
                  <span className="text-slate-500 group-hover:text-slate-300 transition-colors">
                    Click to activate
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default AppearanceSection;

