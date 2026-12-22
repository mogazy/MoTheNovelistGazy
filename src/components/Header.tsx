import { Menu, PenLine, FolderOpen, Settings, Globe } from 'lucide-react';
import { AppLanguage, TabName } from '../types';
import { TranslationDict } from '../i18n';

interface HeaderProps {
  t: TranslationDict;
  language: AppLanguage;
  activeTab: TabName;
  projectTitle: string;
  saveStatus: string;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onSwitchTab: (tab: TabName) => void;
  onProjectTitleChange: (title: string) => void;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
}

export function Header({
  t,
  language,
  activeTab,
  projectTitle,
  saveStatus,
  menuOpen,
  onToggleMenu,
  onSwitchTab,
  onProjectTitleChange,
  onToggleLanguage,
  onOpenSettings,
}: HeaderProps) {
  const isMenuSectionActive = ['characters', 'scenes', 'notes', 'assistant'].includes(activeTab);

  return (
    <header className="app-header sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Navigation & menu trigger */}
        <nav
          className="flex items-center gap-1 sm:gap-2 shrink-0"
          aria-label={language === 'en' ? 'Main navigation' : 'التنقل الرئيسي'}
        >
          <button
            type="button"
            onClick={onToggleMenu}
            aria-expanded={menuOpen}
            aria-controls="main-menu-drawer"
            className={`btn-ghost text-sm ${isMenuSectionActive || menuOpen ? 'is-active' : ''}`}
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span>{t.menu}</span>
          </button>

          <span className="toolbar-divider mx-0.5 sm:mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onSwitchTab('write')}
            className={`nav-link-tab ${activeTab === 'write' ? 'is-active' : ''}`}
          >
            <PenLine className="w-4 h-4 hidden sm:inline shrink-0" />
            <span>{t.write}</span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchTab('file')}
            className={`nav-link-tab ${activeTab === 'file' ? 'is-active' : ''}`}
          >
            <FolderOpen className="w-4 h-4 hidden sm:inline shrink-0" />
            <span>{t.file}</span>
          </button>
        </nav>

        {/* Zone 2: Editable work title (quiet center presence) */}
        <div className="hidden md:flex flex-1 justify-center min-w-0 px-4">
          <input
            id="project-title-input"
            type="text"
            value={projectTitle}
            onChange={(e) => onProjectTitleChange(e.target.value)}
            aria-label={t.workTitleAria}
            placeholder={t.workTitlePlaceholder}
            title={t.workTitleTooltip}
            className="w-full max-w-[300px] text-center bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-[var(--border-strong)] focus:bg-[var(--bg-paper)] rounded-md px-3 py-1 text-sm font-semibold text-[var(--text-main)] focus:outline-none truncate transition-colors"
          />
        </div>

        {/* Zone 3: Save indicator, language switcher & settings button */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => onProjectTitleChange(e.target.value)}
            aria-label={t.workTitleAria}
            className="md:hidden bg-transparent border-0 text-sm font-semibold text-[var(--text-main)] focus:outline-none truncate max-w-[100px] sm:max-w-[160px]"
          />
          <span
            className="hidden lg:inline text-xs tabular-nums whitespace-nowrap"
            style={{ color: 'var(--text-muted)' }}
          >
            {saveStatus}
          </span>

          <button
            type="button"
            onClick={onToggleLanguage}
            title={t.langSwitchTitle}
            aria-label={t.langSwitchTitle}
            className="btn-ghost py-1.5 px-2 text-xs font-semibold"
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>{t.langSwitchLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.openSettingsAria}
            title={t.settings}
            className="btn-ghost p-2"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
