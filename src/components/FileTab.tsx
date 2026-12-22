import {
  FileJson,
  Upload,
  FileText,
  FileCode2,
  BookMarked,
  Printer,
  Download,
  Loader2,
} from 'lucide-react';
import { ProjectState } from '../types';
import { TranslationDict } from '../i18n';
import { countChars, countWords, htmlToPlainText } from '../utils/textAndExport';

interface FileTabProps {
  t: TranslationDict;
  state: ProjectState;
  includeKeyInBackup: boolean;
  pdfExporting: boolean;
  onToggleIncludeKey: (value: boolean) => void;
  onUpdateProjectTitle: (title: string) => void;
  onUpdateCurrentPageTitle: (title: string) => void;
  onExportJSON: () => void;
  onImportJSON: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
  onExportTxt: () => void;
  onExportHtml: () => void;
}

export function FileTab({
  t,
  state,
  includeKeyInBackup,
  pdfExporting,
  onToggleIncludeKey,
  onUpdateProjectTitle,
  onUpdateCurrentPageTitle,
  onExportJSON,
  onImportJSON,
  onExportDocx,
  onExportPdf,
  onExportTxt,
  onExportHtml,
}: FileTabProps) {
  const { totalWords, totalChars } = state.pages.reduce(
    (acc, p) => {
      const txt = htmlToPlainText(p.html);
      return {
        totalWords: acc.totalWords + countWords(txt),
        totalChars: acc.totalChars + countChars(txt),
      };
    },
    { totalWords: 0, totalChars: 0 }
  );
  const currentPage = state.pages[state.currentPageIndex];

  const stats = [
    { label: t.statPages, value: state.pages.length },
    { label: t.statWords, value: totalWords },
    { label: t.statChars, value: totalChars },
    { label: t.statCharacters, value: state.characters.length },
    { label: t.statScenes, value: state.scenes.length },
    { label: t.statNotes, value: state.notes.length },
  ];

  return (
    <section className="max-w-4xl mx-auto space-y-6">
      <div className="pb-4 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
        <h2 className="text-xl font-bold tracking-tight mb-1">{t.fileHeading}</h2>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {t.fileDesc}
        </p>
      </div>

      {/* Title & stats */}
      <div className="surface-panel p-5 sm:p-6 space-y-5">
        <h3
          className="font-bold text-sm pb-2.5 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {t.nameAndTitle}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.workNameLabel}
            </label>
            <input
              type="text"
              value={state.title}
              onChange={(e) => onUpdateProjectTitle(e.target.value)}
              placeholder={t.untitledWork}
              className="field-control"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.currentPageTitleLabel}
            </label>
            <input
              type="text"
              value={currentPage?.title || ''}
              onChange={(e) => onUpdateCurrentPageTitle(e.target.value)}
              placeholder={t.currentPageTitlePlaceholder}
              className="field-control"
            />
          </div>
        </div>

        <div
          className="pt-4 border-t grid grid-cols-3 sm:grid-cols-6 gap-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {stats.map((s) => (
            <div key={s.label}>
              <div className="text-lg font-bold tabular-nums leading-tight">{s.value}</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Exports & Backup */}
      <div className="surface-panel p-5 sm:p-6 space-y-5">
        <h3
          className="font-bold text-sm pb-2.5 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {t.saveExportRestore}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
          {/* JSON Backup */}
          <div className="space-y-2.5 pb-5 sm:pb-0 border-b sm:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center gap-2 font-bold text-sm">
              <FileJson className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <span>{t.jsonTitle}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.jsonDesc}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onExportJSON}
                className="btn-primary py-1.5 px-3.5 text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.saveJson}</span>
              </button>
              <label className="btn-secondary py-1.5 px-3.5 text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.restoreFile}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={onImportJSON}
                />
              </label>
            </div>
          </div>

          {/* PDF Export */}
          <div className="space-y-2.5 pb-5 sm:pb-0 border-b sm:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center gap-2 font-bold text-sm">
              <Printer className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <span>{t.pdfTitle}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.pdfDesc}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onExportPdf}
                disabled={pdfExporting}
                className="btn-primary py-1.5 px-3.5 text-xs"
              >
                {pdfExporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Printer className="w-3.5 h-3.5" />
                )}
                <span>{pdfExporting ? t.pdfExporting : t.exportPdf}</span>
              </button>
            </div>
          </div>

          {/* Word .docx */}
          <div className="space-y-2.5 pb-5 sm:pb-0 border-b sm:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center gap-2 font-bold text-sm">
              <BookMarked className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <span>{t.docxTitle}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.docxDesc}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onExportDocx}
                className="btn-secondary py-1.5 px-3.5 text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportDocx}</span>
              </button>
            </div>
          </div>

          {/* Plain text */}
          <div className="space-y-2.5 pb-5 sm:pb-0 border-b sm:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center gap-2 font-bold text-sm">
              <FileText className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <span>{t.txtTitle}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.txtDesc}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onExportTxt}
                className="btn-secondary py-1.5 px-3.5 text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportTxt}</span>
              </button>
            </div>
          </div>

          {/* Standalone HTML */}
          <div className="space-y-2.5 sm:col-span-2 pt-2 sm:pt-3 sm:border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center gap-2 font-bold text-sm">
              <FileCode2 className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <span>{t.htmlTitle}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.htmlDesc}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onExportHtml}
                className="btn-secondary py-1.5 px-3.5 text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportHtml}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          <label
            className="flex items-center gap-2 text-xs cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <input
              type="checkbox"
              checked={includeKeyInBackup}
              onChange={(e) => onToggleIncludeKey(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>{t.includeKeyLabel}</span>
          </label>
        </div>
      </div>
    </section>
  );
}
