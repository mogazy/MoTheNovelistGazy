import {
  X,
  PenLine,
  FolderOpen,
  Users,
  Clapperboard,
  NotebookPen,
  Search,
  Settings,
} from 'lucide-react';
import { AppLanguage, TabName, ThemeMode } from '../types';
import { TranslationDict } from '../i18n';

interface MainMenuDrawerProps {
  t: TranslationDict;
  language: AppLanguage;
  open: boolean;
  activeTab: TabName;
  theme: ThemeMode;
  charCount: number;
  sceneCount: number;
  noteCount: number;
  onClose: () => void;
  onSelectTab: (tab: TabName) => void;
  onOpenSettings: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
}

export function MainMenuDrawer({
  t,
  language,
  open,
  activeTab,
  theme,
  charCount,
  sceneCount,
  noteCount,
  onClose,
  onSelectTab,
  onOpenSettings,
  onChangeTheme,
}: MainMenuDrawerProps) {
  const isLtr = language === 'en';
  const themeItems: { id: ThemeMode; label: string }[] = [
    { id: 'bw', label: t.themeShortBw },
    { id: 'sepia', label: t.themeShortSepia },
    { id: 'dark', label: t.themeShortDark },
  ];

  const NavRow = ({
    tab,
    title,
    subtitle,
    icon,
    count,
  }: {
    tab: TabName;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    count?: number;
  }) => {
    const isActive = activeTab === tab;
    return (
      <button
        type="button"
        onClick={() => {
          onSelectTab(tab);
          onClose();
        }}
        className={`w-full ${isLtr ? 'text-left' : 'text-right'} flex items-start gap-3 px-3 py-2.5 rounded-lg border transition-colors cursor-pointer`}
        style={{
          backgroundColor: isActive ? 'var(--bg-subtle)' : 'transparent',
          borderColor: isActive ? 'var(--border-hairline)' : 'transparent',
          color: 'var(--text-main)',
        }}
        onMouseEnter={(e) => {
          if (!isActive) e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
        }}
        onMouseLeave={(e) => {
          if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
        }}
      >
        <span
          className="mt-0.5 shrink-0"
          style={{ color: isActive ? 'var(--text-main)' : 'var(--text-muted)' }}
        >
          {icon}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-sm ${isActive ? 'font-bold' : 'font-semibold'}`}>{title}</span>
            {typeof count === 'number' && (
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {count}
              </span>
            )}
          </div>
          <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </p>
        </div>
      </button>
    );
  };

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`overlay-backdrop fixed inset-0 z-50 transition-opacity duration-200 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        id="main-menu-drawer"
        aria-label={t.menu}
        className={`drawer-panel fixed top-0 ${
          isLtr ? 'left-0 border-r' : 'right-0 border-l'
        } h-screen w-[296px] max-w-[86vw] z-[55] flex flex-col transition-transform duration-200 ${
          open ? 'translate-x-0' : isLtr ? '-translate-x-full' : 'translate-x-full'
        }`}
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2 className="text-base font-bold leading-snug">{t.menu}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {t.drawerSubtitle}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-2" aria-label={t.close}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            <NavRow
              tab="write"
              title={t.write}
              subtitle={t.drawerWriteDesc}
              icon={<PenLine className="w-4 h-4" />}
            />
            <NavRow
              tab="file"
              title={t.file}
              subtitle={t.drawerFileDesc}
              icon={<FolderOpen className="w-4 h-4" />}
            />
          </div>

          <div
            className="pt-4 border-t space-y-1"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="px-3 pb-1.5 text-xs font-medium" style={{ color: 'var(--text-soft)' }}>
              {t.drawerElements}
            </div>
            <NavRow
              tab="characters"
              title={t.characters}
              subtitle={t.drawerCharsDesc}
              icon={<Users className="w-4 h-4" />}
              count={charCount}
            />
            <NavRow
              tab="scenes"
              title={t.scenes}
              subtitle={t.drawerScenesDesc}
              icon={<Clapperboard className="w-4 h-4" />}
              count={sceneCount}
            />
            <NavRow
              tab="notes"
              title={t.notes}
              subtitle={t.drawerNotesDesc}
              icon={<NotebookPen className="w-4 h-4" />}
              count={noteCount}
            />
          </div>

          <div
            className="pt-4 border-t space-y-1"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <NavRow
              tab="assistant"
              title={t.assistant}
              subtitle={t.drawerAssistantDesc}
              icon={<Search className="w-4 h-4" />}
            />
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className={`w-full ${isLtr ? 'text-left' : 'text-right'} flex items-start gap-3 px-3 py-2.5 rounded-lg border border-transparent transition-colors cursor-pointer`}
              style={{ color: 'var(--text-main)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <span className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }}>
                <Settings className="w-4 h-4" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold">{t.settings}</div>
                <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                  {t.drawerSettingsDesc}
                </p>
              </div>
            </button>
          </div>
        </div>

        <div
          className="px-4 py-3.5 border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
            {t.visualTheme}
          </div>
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-lg"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            {themeItems.map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTheme(item.id)}
                  className="py-1.5 px-2 text-xs rounded-md transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-paper)' : 'transparent',
                    color: active ? 'var(--text-main)' : 'var(--text-muted)',
                    fontWeight: active ? 600 : 500,
                    boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </>
  );
}
