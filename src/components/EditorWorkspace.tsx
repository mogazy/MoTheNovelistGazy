import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Type,
  SpellCheck2,
  FilePlus2,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Bold,
  Italic,
  Underline,
  AlignRight,
  AlignCenter,
  AlignLeft,
  AlignJustify,
  Trash2,
  X,
  Copy,
  Check,
  Loader2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AppLanguage,
  EditorSettings,
  ExportPageSize,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  StoryPage,
  genId,
  getPageLayoutPx,
} from '../types';
import { TranslationDict } from '../i18n';
import {
  countChars,
  countWords,
  htmlToPlainText,
  sanitizeEditorHtml,
} from '../utils/textAndExport';
import {
  focusEditorEdge,
  isCaretAtStartOf,
  splitOverflowFromEditor,
} from '../utils/pagination';

interface GrammarState {
  open: boolean;
  loading: boolean;
  preview: string;
  result: string;
}

interface EditorWorkspaceProps {
  t: TranslationDict;
  language: AppLanguage;
  pages: StoryPage[];
  currentPageIndex: number;
  pageSyncToken: number;
  settings: EditorSettings;
  refOpen: boolean;
  grammar: GrammarState;
  onToggleRef: () => void;
  onAddPage: () => void;
  onGoToPage: (index: number) => void;
  onSetActivePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onBatchUpdatePages: (nextPages: StoryPage[], nextCurrentIndex: number, immediate?: boolean) => void;
  onUpdatePageTitleByIndex: (index: number, title: string) => void;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  onRunGrammarCheck: () => void;
  onCloseGrammar: () => void;
  onNotify: (msg: string) => void;
  scrollRequestToken: number;
}

interface PendingCaretRestore {
  pageId: string;
  charOffset: number;
  scrollIntoView: boolean;
}

function getCaretCharOffset(container: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !container.contains(sel.anchorNode)) {
    return null;
  }
  const preRange = document.createRange();
  preRange.selectNodeContents(container);
  try {
    preRange.setEnd(sel.anchorNode!, sel.anchorOffset);
    return preRange.toString().length;
  } catch {
    return null;
  }
}

function restoreCaretByCharOffset(container: HTMLElement, targetOffset: number): void {
  container.focus({ preventScroll: true });
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, targetOffset);
  let lastText: Text | null = null;
  let current: Node | null = walker.nextNode();
  while (current) {
    const tNode = current as Text;
    lastText = tNode;
    const len = tNode.nodeValue?.length || 0;
    if (remaining <= len) {
      const range = document.createRange();
      range.setStart(tNode, remaining);
      range.collapse(true);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
      return;
    }
    remaining -= len;
    current = walker.nextNode();
  }
  if (lastText) {
    const range = document.createRange();
    range.setStart(lastText, lastText.nodeValue?.length || 0);
    range.collapse(true);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  } else {
    focusEditorEdge(container, 'start');
  }
}

function fragmentToHtml(frag: DocumentFragment): string {
  const div = document.createElement('div');
  div.appendChild(frag.cloneNode(true));
  return div.innerHTML;
}

export function EditorWorkspace({
  t,
  language,
  pages,
  currentPageIndex,
  pageSyncToken,
  settings,
  refOpen,
  grammar,
  onToggleRef,
  onAddPage,
  onGoToPage,
  onSetActivePage,
  onDeletePage,
  onBatchUpdatePages,
  onUpdatePageTitleByIndex,
  onUpdateSettings,
  onRunGrammarCheck,
  onCloseGrammar,
  onNotify,
  scrollRequestToken,
}: EditorWorkspaceProps) {
  const isLtr = language === 'en';
  const pageSize: ExportPageSize = settings.pageSize || 'A4';
  const layout = getPageLayoutPx(pageSize, settings.marginCm || 2.5);

  const stackContainerRef = useRef<HTMLDivElement | null>(null);
  const sheetRefs = useRef<Map<string, HTMLElement>>(new Map());
  const editorRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const latestPagesRef = useRef(pages);
  latestPagesRef.current = pages;
  const latestCurrentIdxRef = useRef(currentPageIndex);
  latestCurrentIdxRef.current = currentPageIndex;
  const isPaginatingRef = useRef(false);
  const pendingCaretRef = useRef<PendingCaretRestore | null>(null);

  const [containerWidth, setContainerWidth] = useState<number>(layout.pageWidth);
  const [formatBarOpen, setFormatBarOpen] = useState(true);
  const [moreFormatOpen, setMoreFormatOpen] = useState(false);
  const [copiedGrammar, setCopiedGrammar] = useState(false);

  const scale =
    containerWidth > 0 ? Math.min(1, containerWidth / layout.pageWidth) : 1;

  // Measure available width so fixed A4/A5 pages scale proportionally on narrow screens
  useEffect(() => {
    const el = stackContainerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sync HTML into each page's contentEditable only on external sync (JSON import / clear)
  useEffect(() => {
    if (pageSyncToken === 0) return;
    for (const page of pages) {
      const el = editorRefs.current.get(page.id);
      if (!el) continue;
      const safeHtml = sanitizeEditorHtml(page.html || '');
      if (el.innerHTML !== safeHtml) {
        el.innerHTML = safeHtml;
      }
      el.dataset.initialized = '1';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSyncToken]);

  // Restore caret into newly created / target overflow page after React renders it
  useLayoutEffect(() => {
    const pending = pendingCaretRef.current;
    if (!pending) return;
    const el = editorRefs.current.get(pending.pageId);
    if (!el) return;
    pendingCaretRef.current = null;
    restoreCaretByCharOffset(el, pending.charOffset);
    if (pending.scrollIntoView) {
      const sheet = sheetRefs.current.get(pending.pageId);
      sheet?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  // Scroll to target page when triggered externally (navigation dropdown / Prev / Next / Scenes link)
  useEffect(() => {
    if (scrollRequestToken === 0) return;
    const targetPage = pages[currentPageIndex];
    if (!targetPage) return;
    const sheet = sheetRefs.current.get(targetPage.id);
    if (sheet) {
      sheet.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollRequestToken]);

  // Cascading overflow pagination across stacked fixed-height pages
  const cascadeOverflowFrom = useCallback(
    (startIndex: number, immediateSave = false) => {
      if (isPaginatingRef.current) return;
      isPaginatingRef.current = true;

      try {
        const nextPages: StoryPage[] = latestPagesRef.current.map((p) => ({ ...p }));
        let nextActiveIdx = latestCurrentIdxRef.current;
        let changed = false;
        let idx = startIndex;
        let maxPasses = 40; // guard against runaway multi-page loops

        while (idx < nextPages.length && maxPasses > 0) {
          maxPasses--;
          const curPage = nextPages[idx];
          const el = editorRefs.current.get(curPage.id);
          if (!el) break;

          // Capture current page HTML & caret offset before potential split
          const caretOffsetBefore = getCaretCharOffset(el);
          const beforeHtml = el.innerHTML;
          if (curPage.html !== beforeHtml) {
            curPage.html = beforeHtml;
            changed = true;
          }

          const split = splitOverflowFromEditor(el, layout.contentHeight, 2);
          if (!split) {
            break;
          }

          changed = true;
          curPage.html = el.innerHTML;
          const keptCharLen = el.textContent?.length || 0;
          const overflowHtml = fragmentToHtml(split.overflowFragment);

          const caretShouldMoveToNext =
            split.caretMoved ||
            (caretOffsetBefore !== null && caretOffsetBefore > keptCharLen);
          const nextCaretOffset =
            caretOffsetBefore !== null
              ? Math.max(0, caretOffsetBefore - keptCharLen)
              : 0;

          if (idx + 1 < nextPages.length) {
            const nextPage = nextPages[idx + 1];
            const nextEl = editorRefs.current.get(nextPage.id);
            if (nextEl) {
              // Insert overflow directly at the start of the next page's DOM
              const insertFrag = split.overflowFragment;
              nextEl.insertBefore(insertFrag, nextEl.firstChild);
              nextPage.html = nextEl.innerHTML;
            } else {
              nextPage.html = overflowHtml + (nextPage.html || '');
            }

            if (caretShouldMoveToNext) {
              nextActiveIdx = idx + 1;
              if (nextEl) {
                restoreCaretByCharOffset(nextEl, nextCaretOffset);
                sheetRefs.current
                  .get(nextPage.id)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              } else {
                pendingCaretRef.current = {
                  pageId: nextPage.id,
                  charOffset: nextCaretOffset,
                  scrollIntoView: true,
                };
              }
            }
            idx++;
          } else {
            // Last page overflowed: open a brand-new fixed-size page right below it!
            const newPage: StoryPage = {
              id: genId(),
              title: '',
              html: overflowHtml,
            };
            nextPages.push(newPage);
            if (caretShouldMoveToNext) {
              nextActiveIdx = nextPages.length - 1;
              pendingCaretRef.current = {
                pageId: newPage.id,
                charOffset: nextCaretOffset,
                scrollIntoView: true,
              };
            }
            break;
          }
        }

        if (changed) {
          onBatchUpdatePages(nextPages, nextActiveIdx, immediateSave);
        }
      } finally {
        isPaginatingRef.current = false;
      }
    },
    [layout.contentHeight, onBatchUpdatePages]
  );

  // Reflow pages when user changes fixed page size (A4 <-> A5), margins, font, size, or line height
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      cascadeOverflowFrom(0, true);
    });
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    settings.pageSize,
    settings.marginCm,
    settings.fontFamily,
    settings.fontSize,
    settings.lineHeight,
  ]);

  // If overflow created a new page that itself overflows (e.g. giant multi-page paste), keep cascading
  useEffect(() => {
    const lastIdx = pages.length - 1;
    if (lastIdx < 0) return;
    const rafId = requestAnimationFrame(() => {
      const lastEl = editorRefs.current.get(pages[lastIdx].id);
      if (lastEl && lastEl.scrollHeight > layout.contentHeight + 2) {
        cascadeOverflowFrom(lastIdx, true);
      }
    });
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages.length, layout.contentHeight]);

  const handlePageInput = (pageIndex: number) => {
    if (isPaginatingRef.current) return;
    if (currentPageIndex !== pageIndex) {
      onSetActivePage(pageIndex);
    }
    cascadeOverflowFrom(pageIndex, false);
  };

  const handlePageKeyDown = (pageIndex: number, e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Backspace' && pageIndex > 0 && isCaretAtStartOf(el)) {
      e.preventDefault();
      const prevPage = pages[pageIndex - 1];
      const prevEl = prevPage ? editorRefs.current.get(prevPage.id) : null;
      if (prevEl) {
        onSetActivePage(pageIndex - 1);
        focusEditorEdge(prevEl, 'end');
        sheetRefs.current
          .get(prevPage.id)
          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const getActiveEditorEl = (): HTMLDivElement | null => {
    const activePage = pages[currentPageIndex] || pages[0];
    if (!activePage) return null;
    return editorRefs.current.get(activePage.id) || null;
  };

  const execCmd = (cmd: string, value: string | undefined = undefined) => {
    const el = getActiveEditorEl();
    if (!el) return;
    el.focus({ preventScroll: true });
    document.execCommand(cmd, false, value);
    cascadeOverflowFrom(currentPageIndex, false);
  };

  const execBlock = (tag: string) => {
    const el = getActiveEditorEl();
    if (!el) return;
    el.focus({ preventScroll: true });
    document.execCommand('formatBlock', false, tag);
    cascadeOverflowFrom(currentPageIndex, false);
  };

  const insertText = (str: string) => {
    const el = getActiveEditorEl();
    if (!el) return;
    el.focus({ preventScroll: true });
    document.execCommand('insertText', false, str);
    cascadeOverflowFrom(currentPageIndex, false);
  };

  const insertSceneBreak = () => {
    const el = getActiveEditorEl();
    if (!el) return;
    el.focus({ preventScroll: true });
    document.execCommand('insertHTML', false, '<div class="scene-break">* * *</div><p><br></p>');
    cascadeOverflowFrom(currentPageIndex, false);
  };

  const applyParagraphIndent = (value: string) => {
    const surface = getActiveEditorEl();
    const sel = window.getSelection();
    if (!surface || !sel || sel.rangeCount === 0 || !surface.contains(sel.anchorNode)) {
      onNotify(t.placeCursorFirst);
      return;
    }
    let node: Node | null =
      sel.anchorNode && sel.anchorNode.nodeType === 3
        ? sel.anchorNode.parentElement
        : sel.anchorNode;
    while (
      node &&
      node !== surface &&
      !['P', 'DIV', 'H1', 'H2', 'BLOCKQUOTE'].includes((node as HTMLElement).tagName)
    ) {
      node = node.parentElement;
    }
    if (node && node !== surface) {
      (node as HTMLElement).style.textIndent = value;
    } else {
      document.execCommand('formatBlock', false, 'P');
      const updatedSel = window.getSelection();
      if (updatedSel && updatedSel.rangeCount > 0) {
        let pNode: Node | null =
          updatedSel.anchorNode && updatedSel.anchorNode.nodeType === 3
            ? updatedSel.anchorNode.parentElement
            : updatedSel.anchorNode;
        while (
          pNode &&
          pNode !== surface &&
          !['P', 'DIV', 'H1', 'H2', 'BLOCKQUOTE'].includes((pNode as HTMLElement).tagName)
        ) {
          pNode = pNode.parentElement;
        }
        if (pNode && pNode !== surface) {
          (pNode as HTMLElement).style.textIndent = value;
        }
      }
    }
    cascadeOverflowFrom(currentPageIndex, false);
  };

  const copyGrammarResult = async () => {
    if (!grammar.result) return;
    try {
      await navigator.clipboard.writeText(grammar.result);
      setCopiedGrammar(true);
      setTimeout(() => setCopiedGrammar(false), 1800);
    } catch {
      onNotify(t.copyFailed);
    }
  };

  const { totalWordCount, totalCharCount } = pages.reduce(
    (acc, p) => {
      const txt = htmlToPlainText(p.html || '');
      return {
        totalWordCount: acc.totalWordCount + countWords(txt),
        totalCharCount: acc.totalCharCount + countChars(txt),
      };
    },
    { totalWordCount: 0, totalCharCount: 0 }
  );

  return (
    <div className="w-full">
      {/* Sticky compact document toolbar */}
      <div className="sticky top-[62px] z-30 max-w-[820px] mx-auto mb-5 space-y-2">
        <div
          className="surface-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setFormatBarOpen((v) => !v)}
              className={`tool-btn px-2.5 py-1.5 text-xs sm:text-[13px] ${
                formatBarOpen ? 'is-active' : ''
              }`}
            >
              <Type className="w-3.5 h-3.5 shrink-0" />
              <span>{t.format}</span>
            </button>

            <button
              type="button"
              onClick={onRunGrammarCheck}
              className="tool-btn px-2.5 py-1.5 text-xs sm:text-[13px]"
            >
              <SpellCheck2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.grammarCheck}</span>
            </button>

            <button
              type="button"
              onClick={onAddPage}
              className="tool-btn px-2.5 py-1.5 text-xs sm:text-[13px]"
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.addPage}</span>
            </button>

            <button
              type="button"
              onClick={onToggleRef}
              className={`tool-btn px-2.5 py-1.5 text-xs sm:text-[13px] ${
                refOpen ? 'is-active' : ''
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{t.quickRef}</span>
            </button>
          </div>

          {/* Fixed Page Size toggle + Navigation + Totals */}
          <div
            className="flex flex-wrap items-center gap-1.5 text-xs sm:text-[13px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <select
              aria-label={t.exportPageSizeLabel}
              title={t.exportPageSizeLabel}
              value={pageSize}
              onChange={(e) =>
                onUpdateSettings({ pageSize: e.target.value as ExportPageSize })
              }
              className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-md px-2 py-0.5 text-xs font-semibold text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="A4">A4</option>
              <option value="A5">A5</option>
            </select>

            <span className="hidden sm:block toolbar-divider mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => onGoToPage(currentPageIndex - 1)}
              disabled={currentPageIndex === 0}
              className="tool-btn px-1.5 py-1"
              title={t.back}
            >
              {isLtr ? (
                <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{t.back}</span>
            </button>

            <div className="flex items-center gap-1 tabular-nums">
              <select
                aria-label={t.selectPageAria}
                value={currentPageIndex}
                onChange={(e) => onGoToPage(parseInt(e.target.value, 10))}
                className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-md px-1.5 py-0.5 text-xs font-semibold text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] cursor-pointer tabular-nums"
              >
                {pages.map((p, idx) => (
                  <option key={p.id} value={idx}>
                    {idx + 1}
                  </option>
                ))}
              </select>
              <span>
                {t.of} {pages.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onGoToPage(currentPageIndex + 1)}
              disabled={currentPageIndex === pages.length - 1}
              className="tool-btn px-1.5 py-1"
              title={t.next}
            >
              <span className="hidden md:inline">{t.next}</span>
              {isLtr ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>

            <span className="hidden sm:block toolbar-divider mx-0.5" aria-hidden="true" />
            <span className="hidden sm:inline tabular-nums whitespace-nowrap text-xs">
              {totalWordCount} {t.wordUnit} · {totalCharCount} {t.charUnit}
            </span>
          </div>
        </div>

        {/* Collapsible Formatting Bar */}
        {formatBarOpen && (
          <div className="surface-panel px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label={t.fontFamilyTitle}
                  title={t.fontFamilyTitle}
                  value={settings.fontFamily}
                  onChange={(e) => onUpdateSettings({ fontFamily: e.target.value })}
                  className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-md px-2 py-1 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={t.fontSizeTitle}
                  title={t.fontSizeTitle}
                  value={settings.fontSize}
                  onChange={(e) => onUpdateSettings({ fontSize: parseInt(e.target.value, 10) })}
                  className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-md px-2 py-1 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] cursor-pointer tabular-nums"
                >
                  {FONT_SIZE_OPTIONS.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>

                <span className="toolbar-divider mx-0.5" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('bold')}
                  className="tool-btn"
                  title={t.bold}
                >
                  <Bold className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t.bold}</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('italic')}
                  className="tool-btn"
                  title={t.italic}
                >
                  <Italic className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t.italic}</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('underline')}
                  className="tool-btn"
                  title={t.underline}
                >
                  <Underline className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t.underline}</span>
                </button>

                <span className="toolbar-divider mx-0.5" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('justifyRight')}
                  className="tool-btn"
                  title={t.alignRight}
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('justifyCenter')}
                  className="tool-btn"
                  title={t.alignCenter}
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('justifyLeft')}
                  className="tool-btn"
                  title={t.alignLeft}
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execCmd('justifyFull')}
                  className="tool-btn"
                  title={t.alignJustify}
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMoreFormatOpen((v) => !v)}
                className="tool-btn text-xs"
              >
                <span>{moreFormatOpen ? t.less : t.more}</span>
                {moreFormatOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {moreFormatOpen && (
              <div
                className="pt-2 mt-2 border-t flex flex-wrap items-center gap-2 text-xs"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <label className="flex items-center gap-1.5">
                  <span style={{ color: 'var(--text-muted)' }}>{t.lineHeight}</span>
                  <select
                    value={settings.lineHeight}
                    onChange={(e) => onUpdateSettings({ lineHeight: e.target.value })}
                    className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-md px-2 py-0.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] tabular-nums"
                  >
                    {LINE_HEIGHT_OPTIONS.map((lh) => (
                      <option key={lh} value={lh}>
                        {lh}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="toolbar-divider" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyParagraphIndent('2em')}
                  className="tool-btn"
                >
                  {t.indent}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyParagraphIndent('0px')}
                  className="tool-btn"
                >
                  {t.removeIndent}
                </button>

                <span className="toolbar-divider" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execBlock('H1')}
                  className="tool-btn"
                >
                  {t.heading1}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execBlock('H2')}
                  className="tool-btn"
                >
                  {t.heading2}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execBlock('P')}
                  className="tool-btn"
                >
                  {t.paragraph}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execBlock('BLOCKQUOTE')}
                  className="tool-btn"
                >
                  {t.quote}
                </button>

                <span className="toolbar-divider" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertText('« »')}
                  className="tool-btn font-serif"
                >
                  « »
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertText('—')}
                  className="tool-btn"
                >
                  —
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={insertSceneBreak}
                  className="tool-btn"
                >
                  {t.sceneBreak}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Vertical Stack of Fixed-Size A4 / A5 Document Sheets */}
      <div ref={stackContainerRef} className="w-full flex flex-col items-center gap-7 pb-10">
        {pages.map((page, idx) => {
          const isActive = idx === currentPageIndex;
          const plainText = htmlToPlainText(page.html || '');
          const wordCount = countWords(plainText);
          const charCount = countChars(plainText);

          return (
            <div
              key={page.id}
              ref={(node) => {
                if (node) sheetRefs.current.set(page.id, node);
                else sheetRefs.current.delete(page.id);
              }}
              className="relative mx-auto shrink-0 scroll-mt-[175px]"
              style={{
                width: `${Math.round(layout.pageWidth * scale)}px`,
                height: `${Math.round(layout.pageHeight * scale)}px`,
              }}
            >
              <article
                className={`paper-sheet ${isActive ? 'is-active-page' : ''}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '50%',
                  width: `${layout.pageWidth}px`,
                  height: `${layout.pageHeight}px`,
                  paddingLeft: `${layout.paddingX}px`,
                  paddingRight: `${layout.paddingX}px`,
                  transform: `translateX(-50%) scale(${scale})`,
                  transformOrigin: 'top center',
                }}
                onMouseDown={() => {
                  if (currentPageIndex !== idx) onSetActivePage(idx);
                }}
              >
                {/* Top margin header band */}
                <div
                  className="flex items-end justify-between gap-2 pb-2.5 shrink-0 border-b text-[11px]"
                  style={{
                    height: `${layout.headerHeight}px`,
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span
                      className="font-semibold shrink-0 tabular-nums"
                      style={{ color: 'var(--text-main)' }}
                    >
                      {t.pageLabel(idx + 1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <input
                      type="text"
                      value={page.title || ''}
                      onFocus={() => {
                        if (currentPageIndex !== idx) onSetActivePage(idx);
                      }}
                      onChange={(e) => onUpdatePageTitleByIndex(idx, e.target.value)}
                      placeholder={t.pageTitlePlaceholder}
                      className="bg-transparent border-0 focus:outline-none w-full text-xs text-[var(--text-main)] placeholder:text-[var(--text-soft)]"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="tabular-nums whitespace-nowrap">
                      {t.wordsInPage(wordCount, charCount)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePage(idx);
                      }}
                      className="btn-danger-ghost p-1"
                      title={t.deletePage}
                      aria-label={t.deletePage}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Fixed-height writing area matching exported PDF page geometry */}
                <div
                  ref={(node) => {
                    if (node) {
                      editorRefs.current.set(page.id, node);
                      // Initialize HTML immediately upon mount so overflow/import never shows blank
                      const safeHtml = sanitizeEditorHtml(page.html || '');
                      if (node.dataset.initialized !== '1') {
                        node.innerHTML = safeHtml;
                        node.dataset.initialized = '1';
                      }
                    } else {
                      editorRefs.current.delete(page.id);
                    }
                  }}
                  id={isActive ? 'editor-surface' : undefined}
                  className="editor-surface pt-4"
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck
                  lang={language}
                  dir={isLtr ? 'ltr' : 'rtl'}
                  data-placeholder={idx === 0 ? t.editorPlaceholder : ''}
                  style={{
                    height: `${layout.contentHeight}px`,
                    maxHeight: `${layout.contentHeight}px`,
                    lineHeight: settings.lineHeight || '1.8',
                    boxSizing: 'border-box',
                  }}
                  onFocus={() => {
                    if (currentPageIndex !== idx) onSetActivePage(idx);
                  }}
                  onInput={() => handlePageInput(idx)}
                  onKeyDown={(e) => handlePageKeyDown(idx, e)}
                />

                {/* Bottom margin footer band */}
                <footer
                  className="flex items-center justify-center text-xs tabular-nums select-none shrink-0"
                  style={{
                    height: `${layout.footerHeight}px`,
                    color: 'var(--text-soft)',
                  }}
                >
                  — {idx + 1} —
                </footer>
              </article>
            </div>
          );
        })}

        {/* Quiet button at the end of the stack to append a new blank sheet */}
        <button
          type="button"
          onClick={onAddPage}
          className="btn-secondary text-xs py-2 px-4 mt-1"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>{t.addPage}</span>
        </button>
      </div>

      {/* Floating Grammar Check Result Panel */}
      {grammar.open && (
        <div
          className={`surface-panel fixed bottom-5 ${
            isLtr ? 'right-5' : 'left-5'
          } w-[360px] max-w-[calc(100vw-32px)] max-h-[62vh] flex flex-col z-40 modal-enter`}
          style={{ boxShadow: 'var(--drawer-shadow)' }}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <span className="font-bold text-sm">{t.grammarResultTitle}</span>
            <div className="flex items-center gap-1">
              {grammar.result && !grammar.loading && (
                <button
                  type="button"
                  onClick={copyGrammarResult}
                  className="tool-btn p-1.5"
                  title={t.copyResult}
                >
                  {copiedGrammar ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onCloseGrammar}
                className="tool-btn p-1.5"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4 overflow-y-auto space-y-3 text-xs">
            <div
              className="p-2.5 rounded-lg leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              {grammar.preview}
            </div>
            {grammar.loading ? (
              <div className="flex items-center gap-2 py-3 text-sm" style={{ color: 'var(--text-muted)' }}>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.grammarChecking}</span>
              </div>
            ) : (
              <div className="markdown-body leading-relaxed text-[13px]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {grammar.result}
                </ReactMarkdown>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
