import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CharacterItem,
  DEFAULT_ASSISTANT_PROMPT,
  DEFAULT_GRAMMAR_PROMPT,
  EditorSettings,
  NoteItem,
  ProjectState,
  STORAGE_KEY,
  SceneItem,
  TabName,
  createDefaultSettings,
  createInitialState,
  genId,
} from './types';
import { getTranslations } from './i18n';
import {
  buildProjectContext,
  exportProjectJSON,
  exportToDocx,
  exportToHtml,
  exportToPdf,
  exportToTxt,
  sanitizeEditorHtml,
} from './utils/textAndExport';
import { callLLM } from './utils/llm';
import { Header } from './components/Header';
import { MainMenuDrawer } from './components/MainMenuDrawer';
import { QuickRefDrawer } from './components/QuickRefDrawer';
import { EditorWorkspace } from './components/EditorWorkspace';
import { CharactersTab } from './components/CharactersTab';
import { ScenesTab } from './components/ScenesTab';
import { NotesTab } from './components/NotesTab';
import { AssistantTab } from './components/AssistantTab';
import { FileTab } from './components/FileTab';
import { SettingsModal } from './components/SettingsModal';
import { ConfirmModal, Toast } from './components/ConfirmModal';
import { GlassBackdrop } from './components/GlassBackdrop';

function loadInitialProject(): ProjectState {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ProjectState>;
    const mergedSettings: EditorSettings = {
      ...createDefaultSettings(),
      ...(parsed.settings || {}),
    };
    const pages =
      Array.isArray(parsed.pages) && parsed.pages.length > 0
        ? parsed.pages.map((p) => ({
            id: p.id || genId(),
            title: p.title || '',
            html: sanitizeEditorHtml(p.html || ''),
          }))
        : base.pages;
    const rawIdx = typeof parsed.currentPageIndex === 'number' ? parsed.currentPageIndex : 0;
    const currentPageIndex = rawIdx >= 0 && rawIdx < pages.length ? rawIdx : 0;

    return {
      title: parsed.title || base.title,
      pages,
      currentPageIndex,
      characters: Array.isArray(parsed.characters) ? parsed.characters : [],
      scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      assistantHistory: Array.isArray(parsed.assistantHistory) ? parsed.assistantHistory : [],
      settings: mergedSettings,
    };
  } catch {
    return base;
  }
}

export default function App() {
  const [state, setState] = useState<ProjectState>(() => loadInitialProject());
  const [activeTab, setActiveTab] = useState<TabName>('write');
  const [menuOpen, setMenuOpen] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [includeKeyInBackup, setIncludeKeyInBackup] = useState(false);
  const [saveState, setSaveState] = useState<'ready' | 'saving' | 'saved' | 'error'>('ready');
  const [savedTime, setSavedTime] = useState<{ hh: string; mm: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [pageSyncToken, setPageSyncToken] = useState(0);
  const [scrollRequestToken, setScrollRequestToken] = useState(0);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [grammar, setGrammar] = useState({
    open: false,
    loading: false,
    preview: '',
    result: '',
  });

  const language = state.settings.language || 'ar';
  const t = getTranslations(language);

  const confirmResolverRef = useRef<((ok: boolean) => void) | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const saveStatus =
    saveState === 'saving'
      ? t.saving
      : saveState === 'error'
      ? t.saveFailed
      : saveState === 'saved' && savedTime
      ? t.savedAt(savedTime.hh, savedTime.mm)
      : t.saveReady;

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const askConfirm = useCallback((message: string) => {
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmMsg(message);
    });
  }, []);

  const resolveConfirm = useCallback((confirmed: boolean) => {
    setConfirmMsg(null);
    if (confirmResolverRef.current) {
      confirmResolverRef.current(confirmed);
      confirmResolverRef.current = null;
    }
  }, []);

  const persistNow = useCallback((next: ProjectState) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      const now = new Date();
      setSavedTime({
        hh: String(now.getHours()).padStart(2, '0'),
        mm: String(now.getMinutes()).padStart(2, '0'),
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }, []);

  const commitState = useCallback(
    (updater: (prev: ProjectState) => ProjectState, immediate = false) => {
      setState((prev) => {
        const next = updater(prev);
        if (immediate) {
          persistNow(next);
        } else {
          setSaveState('saving');
          if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => {
            persistNow(latestStateRef.current);
          }, 420);
        }
        return next;
      });
    },
    [persistNow]
  );

  // Sync theme, surface style, language, dir, editor font & size on root DOM
  useEffect(() => {
    const theme = state.settings.theme || 'bw';
    const surface = state.settings.surfaceStyle || 'modern';
    const lang = state.settings.language || 'ar';
    const dir = lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-surface', surface);
    document.body.setAttribute('data-surface', surface);
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', dir);
    document.body.setAttribute('dir', dir);
    document.title = `${getTranslations(lang).appName}`;
    document.documentElement.style.setProperty(
      '--editor-font',
      state.settings.fontFamily || "'Amiri', serif"
    );
    document.documentElement.style.setProperty(
      '--editor-size',
      `${state.settings.fontSize || 20}px`
    );
  }, [
    state.settings.theme,
    state.settings.surfaceStyle,
    state.settings.language,
    state.settings.fontFamily,
    state.settings.fontSize,
  ]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        persistNow(latestStateRef.current);
        notify(getTranslations(latestStateRef.current.settings.language || 'ar').savedToast);
        return;
      }
      if (e.key === 'Escape') {
        if (confirmMsg) {
          resolveConfirm(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (menuOpen) {
          setMenuOpen(false);
        } else if (refOpen) {
          setRefOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmMsg, menuOpen, notify, persistNow, refOpen, resolveConfirm, settingsOpen]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleToggleLanguage = () => {
    const nextLang = language === 'ar' ? 'en' : 'ar';
    commitState(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, language: nextLang },
      }),
      true
    );
  };

  // Page management
  const handleAddPage = () => {
    commitState((prev) => {
      const nextPages = [...prev.pages, { id: genId(), title: '', html: '' }];
      notify(t.pageAdded(nextPages.length));
      return {
        ...prev,
        pages: nextPages,
        currentPageIndex: nextPages.length - 1,
      };
    }, true);
    setScrollRequestToken((tok) => tok + 1);
    setActiveTab('write');
  };

  const handleGoToPage = (index: number) => {
    commitState((prev) => {
      if (index < 0 || index >= prev.pages.length) return prev;
      return { ...prev, currentPageIndex: index };
    }, true);
    setScrollRequestToken((tok) => tok + 1);
    setActiveTab('write');
  };

  const handleSetActivePage = useCallback((index: number) => {
    setState((prev) => {
      if (index < 0 || index >= prev.pages.length || prev.currentPageIndex === index) {
        return prev;
      }
      return { ...prev, currentPageIndex: index };
    });
  }, []);

  const handleDeletePage = async (targetIndex: number) => {
    const pagesLen = latestStateRef.current.pages.length;
    if (pagesLen === 1) {
      const ok = await askConfirm(t.confirmClearOnlyPage);
      if (!ok) return;
      commitState(
        (prev) => ({
          ...prev,
          pages: [{ ...prev.pages[0], title: '', html: '' }],
          currentPageIndex: 0,
        }),
        true
      );
      setPageSyncToken((tok) => tok + 1);
      notify(t.pageCleared);
      return;
    }

    const ok = await askConfirm(t.confirmDeletePage(targetIndex + 1));
    if (!ok) return;

    commitState((prev) => {
      const nextPages = prev.pages.filter((_, i) => i !== targetIndex);
      const nextIdx =
        prev.currentPageIndex >= nextPages.length
          ? nextPages.length - 1
          : prev.currentPageIndex > targetIndex
          ? prev.currentPageIndex - 1
          : prev.currentPageIndex;
      return {
        ...prev,
        pages: nextPages,
        currentPageIndex: Math.max(0, nextIdx),
      };
    }, true);
    notify(t.pageDeleted);
  };

  const handleBatchUpdatePages = useCallback(
    (nextPages: ProjectState['pages'], nextCurrentIndex: number, immediate = false) => {
      commitState(
        (prev) => ({
          ...prev,
          pages: nextPages,
          currentPageIndex: Math.max(0, Math.min(nextPages.length - 1, nextCurrentIndex)),
        }),
        immediate
      );
    },
    [commitState]
  );

  const handleUpdatePageTitleByIndex = (index: number, title: string) => {
    commitState((prev) => {
      const pages = prev.pages.map((p, idx) => (idx === index ? { ...p, title } : p));
      return { ...prev, pages };
    }, false);
  };

  const handleUpdatePageTitle = (title: string) => {
    commitState((prev) => {
      const pages = prev.pages.map((p, idx) =>
        idx === prev.currentPageIndex ? { ...p, title } : p
      );
      return { ...prev, pages };
    }, false);
  };

  const handleUpdateProjectTitle = (title: string) => {
    commitState((prev) => ({ ...prev, title }), false);
  };

  const handleUpdateSettings = (patch: Partial<EditorSettings>) => {
    commitState(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }),
      true
    );
  };

  // Characters CRUD
  const handleSaveCharacter = (item: CharacterItem) => {
    commitState((prev) => {
      const exists = prev.characters.some((c) => c.id === item.id);
      return {
        ...prev,
        characters: exists
          ? prev.characters.map((c) => (c.id === item.id ? item : c))
          : [...prev.characters, item],
      };
    }, true);
    notify(t.charSaved);
  };

  const handleDeleteCharacter = async (id: string) => {
    const ok = await askConfirm(t.confirmDeleteChar);
    if (!ok) return;
    commitState(
      (prev) => ({
        ...prev,
        characters: prev.characters.filter((c) => c.id !== id),
      }),
      true
    );
  };

  // Scenes CRUD
  const handleSaveScene = (item: SceneItem) => {
    commitState((prev) => {
      const exists = prev.scenes.some((s) => s.id === item.id);
      return {
        ...prev,
        scenes: exists
          ? prev.scenes.map((s) => (s.id === item.id ? item : s))
          : [...prev.scenes, item],
      };
    }, true);
    notify(t.sceneSaved);
  };

  const handleDeleteScene = async (id: string) => {
    const ok = await askConfirm(t.confirmDeleteScene);
    if (!ok) return;
    commitState(
      (prev) => ({
        ...prev,
        scenes: prev.scenes.filter((s) => s.id !== id),
      }),
      true
    );
  };

  // Notes CRUD
  const handleSaveNote = (item: NoteItem) => {
    commitState((prev) => {
      const exists = prev.notes.some((n) => n.id === item.id);
      return {
        ...prev,
        notes: exists
          ? prev.notes.map((n) => (n.id === item.id ? item : n))
          : [...prev.notes, item],
      };
    }, true);
    notify(t.noteSaved);
  };

  const handleDeleteNote = async (id: string) => {
    const ok = await askConfirm(t.confirmDeleteNote);
    if (!ok) return;
    commitState(
      (prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }),
      true
    );
  };

  // Grammar check
  const handleRunGrammarCheck = async () => {
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString().trim() : '';
    if (!selectedText) {
      notify(t.selectTextForGrammar);
      return;
    }

    const preview = selectedText.length > 140 ? `${selectedText.slice(0, 140)}...` : selectedText;
    setGrammar({ open: true, loading: true, preview, result: '' });

    try {
      const reply = await callLLM(
        state.settings,
        state.settings.grammarPrompt || DEFAULT_GRAMMAR_PROMPT,
        `النص المحدّد للفحص:\n${selectedText}`
      );
      setGrammar({ open: true, loading: false, preview, result: reply });
    } catch (err) {
      setGrammar({
        open: true,
        loading: false,
        preview,
        result: t.grammarFailed(err instanceof Error ? err.message : 'Error'),
      });
    }
  };

  // Smart Assistant
  const handleAskAssistant = async (question: string): Promise<boolean> => {
    setAssistantLoading(true);
    try {
      const context = buildProjectContext(state);
      const answer = await callLLM(
        state.settings,
        state.settings.assistantPrompt || DEFAULT_ASSISTANT_PROMPT,
        `${context}\n=== سؤال الكاتب ===\n${question}`
      );
      const time = new Date().toLocaleTimeString(language === 'en' ? 'en-US' : 'ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      });
      commitState(
        (prev) => ({
          ...prev,
          assistantHistory: [{ q: question, a: answer, time }, ...prev.assistantHistory],
        }),
        true
      );
      return true;
    } catch (err) {
      notify(`${err instanceof Error ? err.message : 'Error'}`);
      return false;
    } finally {
      setAssistantLoading(false);
    }
  };

  const handleClearAssistantHistory = () => {
    commitState((prev) => ({ ...prev, assistantHistory: [] }), true);
  };

  // Import / Export actions
  const handleExportJSON = () => {
    exportProjectJSON(state, includeKeyInBackup);
    notify(t.jsonExported);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ProjectState>;
        if (!parsed.pages || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
          throw new Error(t.invalidFileFormat);
        }
        const pages = parsed.pages.map((p) => ({
          id: p.id || genId(),
          title: p.title || '',
          html: sanitizeEditorHtml(p.html || ''),
        }));
        const rawIdx = typeof parsed.currentPageIndex === 'number' ? parsed.currentPageIndex : 0;
        const safeIdx = rawIdx >= 0 && rawIdx < pages.length ? rawIdx : 0;

        commitState(
          (prev) => ({
            ...prev,
            ...parsed,
            title: parsed.title || prev.title,
            pages,
            currentPageIndex: safeIdx,
            characters: Array.isArray(parsed.characters) ? parsed.characters : [],
            scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
            notes: Array.isArray(parsed.notes) ? parsed.notes : [],
            assistantHistory: Array.isArray(parsed.assistantHistory) ? parsed.assistantHistory : [],
            settings: {
              ...createDefaultSettings(),
              ...(parsed.settings || {}),
            },
          }),
          true
        );
        setPageSyncToken((tok) => tok + 1);
        notify(t.jsonImported);
      } catch (err) {
        notify(t.jsonImportFailed(err instanceof Error ? err.message : t.invalidFileFormat));
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleExportDocx = async () => {
    try {
      await exportToDocx(state);
      notify(t.docxExported);
    } catch (err) {
      notify(t.docxExportFailed(err instanceof Error ? err.message : 'Error'));
    }
  };

  const handleExportPdf = async () => {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      await exportToPdf(latestStateRef.current);
      notify(t.pdfExported);
    } catch (err) {
      notify(t.pdfExportFailed(err instanceof Error ? err.message : 'Error'));
    } finally {
      setPdfExporting(false);
    }
  };

  const handleExportTxt = () => {
    exportToTxt(state);
    notify(t.txtExported);
  };

  const handleExportHtml = () => {
    exportToHtml(state);
    notify(t.htmlExported);
  };

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip">
      <GlassBackdrop
        surfaceStyle={state.settings.surfaceStyle || 'modern'}
        theme={state.settings.theme || 'bw'}
      />

      <Header
        t={t}
        language={language}
        activeTab={activeTab}
        projectTitle={state.title}
        saveStatus={saveStatus}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((v) => !v)}
        onSwitchTab={(tab) => setActiveTab(tab)}
        onProjectTitleChange={handleUpdateProjectTitle}
        onToggleLanguage={handleToggleLanguage}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <MainMenuDrawer
        t={t}
        language={language}
        open={menuOpen}
        activeTab={activeTab}
        theme={state.settings.theme}
        charCount={state.characters.length}
        sceneCount={state.scenes.length}
        noteCount={state.notes.length}
        onClose={() => setMenuOpen(false)}
        onSelectTab={(tab) => setActiveTab(tab)}
        onOpenSettings={() => setSettingsOpen(true)}
        onChangeTheme={(theme) => handleUpdateSettings({ theme })}
      />

      <QuickRefDrawer
        t={t}
        language={language}
        open={refOpen}
        pages={state.pages}
        characters={state.characters}
        scenes={state.scenes}
        notes={state.notes}
        onClose={() => setRefOpen(false)}
        onSaveCharacter={handleSaveCharacter}
        onDeleteCharacter={handleDeleteCharacter}
        onSaveScene={handleSaveScene}
        onDeleteScene={handleDeleteScene}
        onSaveNote={handleSaveNote}
        onDeleteNote={handleDeleteNote}
        onGoToPage={handleGoToPage}
        onNotify={notify}
      />

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-8">
        {activeTab === 'write' && (
          <EditorWorkspace
            t={t}
            language={language}
            pages={state.pages}
            currentPageIndex={state.currentPageIndex}
            pageSyncToken={pageSyncToken}
            scrollRequestToken={scrollRequestToken}
            settings={state.settings}
            refOpen={refOpen}
            grammar={grammar}
            onToggleRef={() => setRefOpen((v) => !v)}
            onAddPage={handleAddPage}
            onGoToPage={handleGoToPage}
            onSetActivePage={handleSetActivePage}
            onDeletePage={handleDeletePage}
            onBatchUpdatePages={handleBatchUpdatePages}
            onUpdatePageTitleByIndex={handleUpdatePageTitleByIndex}
            onUpdateSettings={handleUpdateSettings}
            onRunGrammarCheck={handleRunGrammarCheck}
            onCloseGrammar={() => setGrammar((g) => ({ ...g, open: false }))}
            onNotify={notify}
          />
        )}

        {activeTab === 'characters' && (
          <CharactersTab
            t={t}
            language={language}
            characters={state.characters}
            onSave={handleSaveCharacter}
            onDelete={handleDeleteCharacter}
            onNotify={notify}
          />
        )}

        {activeTab === 'scenes' && (
          <ScenesTab
            t={t}
            language={language}
            scenes={state.scenes}
            pages={state.pages}
            onSave={handleSaveScene}
            onDelete={handleDeleteScene}
            onGoToPage={handleGoToPage}
            onNotify={notify}
          />
        )}

        {activeTab === 'notes' && (
          <NotesTab
            t={t}
            notes={state.notes}
            onSave={handleSaveNote}
            onDelete={handleDeleteNote}
            onNotify={notify}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantTab
            t={t}
            settings={state.settings}
            history={state.assistantHistory}
            loading={assistantLoading}
            onAsk={handleAskAssistant}
            onClearHistory={handleClearAssistantHistory}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'file' && (
          <FileTab
            t={t}
            state={state}
            includeKeyInBackup={includeKeyInBackup}
            pdfExporting={pdfExporting}
            onToggleIncludeKey={setIncludeKeyInBackup}
            onUpdateProjectTitle={handleUpdateProjectTitle}
            onUpdateCurrentPageTitle={handleUpdatePageTitle}
            onExportJSON={handleExportJSON}
            onImportJSON={handleImportJSON}
            onExportDocx={handleExportDocx}
            onExportPdf={handleExportPdf}
            onExportTxt={handleExportTxt}
            onExportHtml={handleExportHtml}
          />
        )}
      </main>

      <SettingsModal
        t={t}
        open={settingsOpen}
        settings={state.settings}
        pdfExporting={pdfExporting}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onExportJSON={handleExportJSON}
        onImportJSON={handleImportJSON}
        onExportDocx={handleExportDocx}
        onExportPdf={handleExportPdf}
        onExportTxt={handleExportTxt}
        onExportHtml={handleExportHtml}
      />

      <ConfirmModal t={t} message={confirmMsg} onResolve={resolveConfirm} />
      <Toast message={toastMsg} />
    </div>
  );
}
