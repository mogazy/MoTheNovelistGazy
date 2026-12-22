import { useState } from 'react';
import { X, Eye, EyeOff, Loader2, RotateCcw } from 'lucide-react';
import {
  AIProvider,
  AppLanguage,
  DEFAULT_ASSISTANT_PROMPT,
  DEFAULT_GRAMMAR_PROMPT,
  EditorSettings,
  ExportPageSize,
  SurfaceStyle,
  ThemeMode,
} from '../types';
import { TranslationDict } from '../i18n';
import { fetchProviderModels } from '../utils/llm';

interface SettingsModalProps {
  t: TranslationDict;
  open: boolean;
  settings: EditorSettings;
  pdfExporting: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  onExportJSON: () => void;
  onImportJSON: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
  onExportTxt: () => void;
  onExportHtml: () => void;
}

export function SettingsModal({
  t,
  open,
  settings,
  pdfExporting,
  onClose,
  onUpdateSettings,
  onExportJSON,
  onImportJSON,
  onExportDocx,
  onExportPdf,
  onExportTxt,
  onExportHtml,
}: SettingsModalProps) {
  const [showKey, setShowKey] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  if (!open) return null;

  const isLtr = settings.language === 'en';
  const isGlass = settings.surfaceStyle === 'glass';
  const isClassic = settings.surfaceStyle === 'classic';
  const dividerColor = isGlass ? 'var(--glass-border)' : 'var(--border-hairline)';

  const themeSwatches: {
    id: ThemeMode;
    title: string;
    desc: string;
    canvas: string;
    paper: string;
    ink: string;
  }[] = [
    {
      id: 'bw',
      title: t.themeBwTitle,
      desc: t.themeBwDesc,
      canvas: '#f3f3f0',
      paper: '#ffffff',
      ink: '#161614',
    },
    {
      id: 'sepia',
      title: t.themeSepiaTitle,
      desc: t.themeSepiaDesc,
      canvas: '#eae0cd',
      paper: '#fbf5e7',
      ink: '#2e2216',
    },
    {
      id: 'dark',
      title: t.themeDarkTitle,
      desc: t.themeDarkDesc,
      canvas: '#141518',
      paper: '#1e2024',
      ink: '#ece9e2',
    },
  ];

  const surfaceOptions: { id: SurfaceStyle; title: string; desc: string }[] = [
    { id: 'classic', title: t.surfaceClassicTitle, desc: t.surfaceClassicDesc },
    { id: 'modern', title: t.surfaceModernTitle, desc: t.surfaceModernDesc },
    { id: 'glass', title: t.surfaceGlassTitle, desc: t.surfaceGlassDesc },
  ];

  const handleProviderChange = (provider: AIProvider) => {
    onUpdateSettings({ provider, availableModels: [], model: '' });
    setStatusMsg(t.clickConfirmNewProvider);
  };

  const handleVerify = async () => {
    setVerifying(true);
    setStatusMsg(t.verifyingModels);
    try {
      const models = await fetchProviderModels(settings.provider, settings.apiKey);
      onUpdateSettings({ availableModels: models, model: models[0] });
      setStatusMsg(t.verifiedModels(models.length));
    } catch (err) {
      setStatusMsg(`${err instanceof Error ? err.message : 'Error'}`);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="overlay-backdrop fixed inset-0 z-[70] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="surface-panel w-full max-w-[760px] max-h-[88vh] flex flex-col modal-enter overflow-hidden"
        style={{ boxShadow: isGlass ? 'var(--glass-shadow)' : 'var(--drawer-shadow)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b shrink-0"
          style={{ borderColor: dividerColor }}
        >
          <h2 id="settings-modal-title" className="text-lg font-bold">
            {t.settingsHeading}
          </h2>
          <button type="button" onClick={onClose} className="btn-ghost p-2" aria-label={t.close}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {/* 1. Theme, Surface & Language */}
          <div className="space-y-4 pb-6 border-b" style={{ borderColor: dividerColor }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-sm">{t.appearanceHeading}</h3>

              {/* Language selector inside Settings */}
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                {(['ar', 'en'] as AppLanguage[]).map((langOpt) => {
                  const active = (settings.language || 'ar') === langOpt;
                  return (
                    <button
                      key={langOpt}
                      type="button"
                      onClick={() => onUpdateSettings({ language: langOpt })}
                      className="px-3 py-1 text-xs rounded-md transition-all cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--bg-paper)' : 'transparent',
                        color: active ? 'var(--text-main)' : 'var(--text-muted)',
                        fontWeight: active ? 600 : 500,
                        boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                      }}
                    >
                      {langOpt === 'ar' ? 'العربية' : 'English'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {themeSwatches.map((sw) => {
                const active = settings.theme === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: sw.id })}
                    className={`${isLtr ? 'text-left' : 'text-right'} p-3 border transition-all cursor-pointer space-y-2`}
                    style={{
                      borderRadius: isClassic ? '0px' : isGlass ? '14px' : '12px',
                      borderColor: active
                        ? 'var(--accent)'
                        : isGlass
                        ? 'var(--glass-border)'
                        : isClassic
                        ? 'var(--border-strong)'
                        : 'var(--border-hairline)',
                      backgroundColor: isGlass
                        ? active
                          ? 'var(--glass-bg-strong)'
                          : 'var(--glass-input-bg)'
                        : active
                        ? 'var(--bg-hover)'
                        : 'var(--bg-paper)',
                      boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
                    }}
                  >
                    <div
                      className="h-11 p-2 flex items-center justify-center border"
                      style={{
                        borderRadius: isClassic ? '0px' : '8px',
                        backgroundColor: sw.canvas,
                        borderColor: 'rgba(128,128,128,0.2)',
                      }}
                    >
                      <div
                        className="w-full h-full px-2 flex flex-col justify-center gap-1"
                        style={{
                          borderRadius: isClassic ? '0px' : '4px',
                          backgroundColor: sw.paper,
                        }}
                      >
                        <div className="h-1 w-3/4 rounded-full" style={{ backgroundColor: sw.ink }} />
                        <div className="h-1 w-1/2 rounded-full opacity-45" style={{ backgroundColor: sw.ink }} />
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold">{sw.title}</div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {sw.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-1 space-y-2.5">
              <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {t.surfaceStyleLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {surfaceOptions.map((opt) => {
                  const active = (settings.surfaceStyle || 'modern') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ surfaceStyle: opt.id })}
                      className={`${isLtr ? 'text-left' : 'text-right'} p-3 border transition-all cursor-pointer space-y-2.5`}
                      style={{
                        borderRadius: opt.id === 'classic' ? '0px' : opt.id === 'modern' ? '14px' : '16px',
                        borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                        backgroundColor:
                          opt.id === 'glass'
                            ? active
                              ? 'rgba(128,140,220,0.14)'
                              : 'rgba(128,140,220,0.06)'
                            : active
                            ? 'var(--bg-hover)'
                            : 'var(--bg-paper)',
                        boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
                      }}
                    >
                      {opt.id === 'classic' && (
                        <div
                          className="h-12 p-2 flex items-center justify-center border"
                          style={{
                            borderRadius: '0px',
                            backgroundColor: 'var(--bg-app)',
                            borderColor: 'var(--border-strong)',
                          }}
                        >
                          <div
                            className="w-full h-full px-2 flex flex-col justify-center gap-1 border"
                            style={{
                              borderRadius: '0px',
                              backgroundColor: 'var(--bg-paper)',
                              borderColor: 'var(--border-strong)',
                            }}
                          >
                            <div className="h-1 w-4/5" style={{ backgroundColor: 'var(--text-main)' }} />
                            <div className="h-1 w-1/2 opacity-40" style={{ backgroundColor: 'var(--text-main)' }} />
                          </div>
                        </div>
                      )}

                      {opt.id === 'modern' && (
                        <div
                          className="h-12 p-2 flex items-center justify-center"
                          style={{
                            borderRadius: '10px',
                            backgroundColor: 'var(--bg-subtle)',
                          }}
                        >
                          <div
                            className="w-full h-full px-2.5 flex flex-col justify-center gap-1"
                            style={{
                              borderRadius: '8px',
                              backgroundColor: 'var(--bg-paper)',
                              boxShadow: '0 6px 14px -4px rgba(0, 0, 0, 0.22)',
                            }}
                          >
                            <div className="h-1 w-4/5 rounded-full" style={{ backgroundColor: 'var(--text-main)' }} />
                            <div className="h-1 w-1/2 rounded-full opacity-40" style={{ backgroundColor: 'var(--text-main)' }} />
                          </div>
                        </div>
                      )}

                      {opt.id === 'glass' && (
                        <div
                          className="h-12 p-2 relative overflow-hidden flex items-center justify-center"
                          style={{
                            borderRadius: '12px',
                            background:
                              'radial-gradient(circle at 20% 25%, rgba(99,102,241,0.65), transparent 55%), radial-gradient(circle at 80% 75%, rgba(236,72,153,0.55), transparent 55%), radial-gradient(circle at 55% 20%, rgba(14,165,233,0.55), transparent 52%), var(--bg-app)',
                          }}
                        >
                          <div
                            className="w-full h-full px-2.5 flex flex-col justify-center gap-1 relative z-10 border"
                            style={{
                              borderRadius: '8px',
                              backgroundColor:
                                settings.theme === 'dark'
                                  ? 'rgba(30, 32, 42, 0.48)'
                                  : 'rgba(255, 255, 255, 0.46)',
                              borderColor:
                                settings.theme === 'dark'
                                  ? 'rgba(255,255,255,0.28)'
                                  : 'rgba(255,255,255,0.85)',
                              backdropFilter: 'blur(8px)',
                              WebkitBackdropFilter: 'blur(8px)',
                              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
                            }}
                          >
                            <div className="h-1 w-4/5 rounded-full" style={{ backgroundColor: 'var(--text-main)' }} />
                            <div className="h-1 w-1/2 rounded-full opacity-55" style={{ backgroundColor: 'var(--text-main)' }} />
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="text-xs font-bold">{opt.title}</div>
                        <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                          {opt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.exportPageSizeLabel}
                </label>
                <select
                  value={settings.pageSize}
                  onChange={(e) =>
                    onUpdateSettings({ pageSize: e.target.value as ExportPageSize })
                  }
                  className="field-control text-sm"
                >
                  <option value="A4">{t.pageSizeA4}</option>
                  <option value="A5">{t.pageSizeA5}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.marginCmLabel}
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  max={5}
                  value={settings.marginCm}
                  onChange={(e) =>
                    onUpdateSettings({ marginCm: parseFloat(e.target.value) || 2.5 })
                  }
                  className="field-control text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* 2. AI Settings */}
          <div className="space-y-4 pb-6 border-b" style={{ borderColor: dividerColor }}>
            <h3 className="font-bold text-sm">{t.aiSettingsHeading}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--danger-text)' }}>
              {t.apiWarning}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.provider}
                </label>
                <select
                  value={settings.provider}
                  onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                  className="field-control text-sm"
                >
                  <option value="gemini">Gemini (Google)</option>
                  <option value="openai">ChatGPT (OpenAI)</option>
                  <option value="claude">Claude (Anthropic)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.apiKey}
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={settings.apiKey}
                      onChange={(e) => onUpdateSettings({ apiKey: e.target.value.trim() })}
                      placeholder={t.apiKeyPlaceholder}
                      className={`field-control text-sm ${isLtr ? 'pr-9' : 'pl-9'}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className={`absolute ${
                        isLtr ? 'right-2' : 'left-2'
                      } top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer`}
                      aria-label={showKey ? t.hideKey : t.showKey}
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleVerify}
                    disabled={verifying}
                    className="btn-primary py-2 px-4 shrink-0"
                  >
                    {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{t.confirm}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.selectedModel}
                </label>
                <select
                  value={settings.model}
                  onChange={(e) => onUpdateSettings({ model: e.target.value })}
                  className="field-control text-sm"
                >
                  {settings.availableModels.length === 0 ? (
                    <option value="">{t.clickConfirmModels}</option>
                  ) : (
                    settings.availableModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="text-xs pb-2.5" style={{ color: 'var(--text-muted)' }}>
                {statusMsg}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    {t.grammarPromptLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ grammarPrompt: DEFAULT_GRAMMAR_PROMPT })}
                    className="inline-flex items-center gap-1 text-[11px] cursor-pointer hover:underline"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.defaultBtn}</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={settings.grammarPrompt}
                  onChange={(e) => onUpdateSettings({ grammarPrompt: e.target.value })}
                  className="field-control text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    {t.assistantPromptLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ assistantPrompt: DEFAULT_ASSISTANT_PROMPT })}
                    className="inline-flex items-center gap-1 text-[11px] cursor-pointer hover:underline"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.defaultBtn}</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={settings.assistantPrompt}
                  onChange={(e) => onUpdateSettings({ assistantPrompt: e.target.value })}
                  className="field-control text-xs"
                />
              </div>
            </div>
          </div>

          {/* 3. Quick Backup & Export */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm">{t.backupHeading}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--danger-text)' }}>
              {t.storageWarning}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="button" onClick={onExportJSON} className="btn-secondary text-xs">
                {t.saveJson}
              </button>
              <label className="btn-secondary text-xs cursor-pointer">
                <span>{t.restoreFile}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={onImportJSON}
                />
              </label>
              <button
                type="button"
                onClick={onExportPdf}
                disabled={pdfExporting}
                className="btn-primary text-xs"
              >
                {pdfExporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{pdfExporting ? t.pdfExporting : t.exportPdf}</span>
              </button>
              <button type="button" onClick={onExportDocx} className="btn-secondary text-xs">
                {t.exportDocx}
              </button>
              <button type="button" onClick={onExportTxt} className="btn-secondary text-xs">
                {t.exportTxt}
              </button>
              <button type="button" onClick={onExportHtml} className="btn-secondary text-xs">
                {t.exportHtml}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
