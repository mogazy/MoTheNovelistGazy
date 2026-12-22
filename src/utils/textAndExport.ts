import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  TextRun,
} from 'docx';
import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { getPageLayoutPx, PAGE_DIMENSIONS_MM, ProjectState } from '../types';

export function escapeHtml(str: string): string {
  return (str || '').replace(/[&<>"']/g, (m) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[m] || m;
  });
}

export function htmlToPlainText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return div.textContent || div.innerText || '';
}

export function countWords(text: string): number {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean ? clean.split(' ').length : 0;
}

export function countChars(text: string): number {
  const clean = (text || '').replace(/\r?\n/g, '').trim();
  return clean.length;
}

export function sanitizeEditorHtml(html: string): string {
  if (!html) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstChild as HTMLElement | null;
  if (!root) return '';

  const blockedTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META']);
  const walk = (node: Element) => {
    const children = Array.from(node.children);
    for (const child of children) {
      if (blockedTags.has(child.tagName.toUpperCase())) {
        child.remove();
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || (name === 'href' && attr.value.trim().toLowerCase().startsWith('javascript:'))) {
          child.removeAttribute(attr.name);
        }
      }
      walk(child);
    }
  };

  walk(root);
  return root.innerHTML;
}

export function safeFileName(title: string, fallback: string): string {
  const cleaned = (title || fallback).trim().replace(/[^\u0600-\u06FFa-zA-Z0-9_-]/g, '_');
  return cleaned || fallback;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildProjectContext(state: ProjectState): string {
  let ctx = `عنوان العمل: ${state.title}\n\n`;
  ctx += `=== الصفحات ===\n`;
  state.pages.forEach((p, idx) => {
    const txt = htmlToPlainText(p.html).trim();
    ctx += `[صفحة ${idx + 1}${p.title ? ' — ' + p.title : ''}]\n${txt || '(صفحة فارغة)'}\n\n`;
  });
  ctx += `=== الشخصيات ===\n`;
  state.characters.forEach((c) => {
    ctx += `[بطاقة الشخصية: ${c.name}]\nالأسماء الأخرى: ${c.aliases || '-'}\nالوصف: ${c.appearance || '-'}\nنبرة الكلام: ${c.voice || '-'}\nملاحظات: ${c.notes || '-'}\n\n`;
  });
  ctx += `=== المشاهد ===\n`;
  state.scenes.forEach((s, idx) => {
    const pageLabel = s.pageIndex !== '' && s.pageIndex !== undefined ? ` — صفحة ${parseInt(s.pageIndex, 10) + 1}` : '';
    ctx += `[مشهد ${idx + 1}: ${s.title}${pageLabel}]\n${s.summary || '-'}\n\n`;
  });
  ctx += `=== الملاحظات العامة ===\n`;
  state.notes.forEach((n) => {
    ctx += `[ملاحظة: ${n.title}${n.important ? ' (مهمة)' : ''}]\n${n.content || '-'}\n\n`;
  });
  return ctx;
}

export function exportProjectJSON(state: ProjectState, includeApiKey: boolean): void {
  const copy = JSON.parse(JSON.stringify(state)) as ProjectState;
  if (!includeApiKey && copy.settings) {
    copy.settings.apiKey = '';
  }
  const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `${safeFileName(state.title, 'project')}.json`);
}

export function exportToTxt(state: ProjectState): void {
  const parts: string[] = [];
  if (state.title && state.title.trim()) {
    parts.push(state.title.trim());
    parts.push('='.repeat(Math.min(state.title.trim().length, 40)));
    parts.push('');
  }
  state.pages.forEach((page, idx) => {
    if (idx > 0) parts.push('\n' + '-'.repeat(30) + '\n');
    const heading =
      page.title && page.title.trim() ? `صفحة ${idx + 1}: ${page.title.trim()}` : `صفحة ${idx + 1}`;
    parts.push(heading);
    parts.push('');
    parts.push(htmlToPlainText(page.html).trim());
  });
  const blob = new Blob([parts.join('\n')], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `${safeFileName(state.title, 'story')}.txt`);
}

function buildDocumentHtml(state: ProjectState, forPdfPrint: boolean): string {
  const isEn = state.settings.language === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const lang = isEn ? 'en' : 'ar';
  const safeTitle = escapeHtml(state.title || (isEn ? 'Untitled Novel' : 'رواية بلا عنوان'));
  const fontFamily = state.settings.fontFamily || "'Amiri', serif";
  const fontSize = state.settings.fontSize || 20;
  const lineHeight = state.settings.lineHeight || '1.8';
  const pageSize = state.settings.pageSize || 'A4';
  const marginCm = Math.max(1, Math.min(5, state.settings.marginCm || 2.5));

  const pagesHtml = state.pages
    .map(
      (page, idx) => `
    <article class="page">
      ${page.title && page.title.trim() ? `<h2 class="page-title">${escapeHtml(page.title.trim())}</h2>` : ''}
      <div class="page-body">${sanitizeEditorHtml(page.html || '')}</div>
      <div class="page-num">— ${idx + 1} —</div>
    </article>`
    )
    .join('\n');

  const coverHtml = forPdfPrint
    ? `
    <section class="cover-page">
      <h1 class="cover-title">${safeTitle}</h1>
      <div class="cover-meta">${
        isEn
          ? `${state.pages.length} ${state.pages.length === 1 ? 'page' : 'pages'}`
          : `عدد الصفحات: ${state.pages.length}`
      }</div>
    </section>`
    : `<h1 class="work-title">${safeTitle}</h1>`;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Cairo:wght@400;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">
  <style>
    @page { size: ${pageSize}; margin: ${marginCm}cm; }
    * { box-sizing: border-box; }
    body { font-family: ${fontFamily}; font-size: ${fontSize}px; line-height: ${lineHeight}; background: ${forPdfPrint ? '#ffffff' : '#f3f3f0'}; color: #161614; margin: 0; padding: ${forPdfPrint ? '0' : '36px 16px'}; }
    .doc { max-width: ${forPdfPrint ? 'none' : '820px'}; margin: 0 auto; }
    .work-title { text-align: center; font-size: 1.85em; margin-bottom: 36px; }
    .cover-page { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 75vh; text-align: center; page-break-after: always; break-after: page; }
    .cover-title { font-size: 2.2em; font-weight: 700; margin: 0 0 18px 0; }
    .cover-meta { font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 0.78em; color: #5e5e58; padding-top: 16px; border-top: 1px solid #d4d4ce; min-width: 160px; }
    .page { background: #fff; border: ${forPdfPrint ? 'none' : '1px solid #e0dfd9'}; border-radius: ${forPdfPrint ? '0' : '10px'}; padding: ${forPdfPrint ? '0' : '52px 56px'}; margin-bottom: ${forPdfPrint ? '0' : '24px'}; ${forPdfPrint ? 'page-break-after: always; break-after: page;' : ''} }
    .page:last-child { page-break-after: auto; break-after: auto; }
    .page-title { text-align: center; margin-top: 0; margin-bottom: 24px; font-size: 1.35em; }
    .page-body { text-align: start; }
    .page-body p { margin: 0 0 0.75em 0; }
    .page-body h1 { font-size: 1.65em; text-align: center; margin: 0.7em 0 0.6em 0; }
    .page-body h2 { font-size: 1.3em; margin: 0.8em 0 0.45em 0; }
    .page-num { text-align: center; font-size: 0.75em; color: #666; margin-top: 32px; }
    .scene-break { text-align: center; margin: 1.5em 0; letter-spacing: 0.5em; color: #666; }
    blockquote { border-inline-start: 2px solid #888; padding-inline-start: 16px; margin: 14px 20px; color: #555; font-style: italic; }
    @media print {
      body { background: #fff; padding: 0; }
      .page { border: none; border-radius: 0; margin: 0; padding: 0; }
    }
  </style>
</head>
<body>
  <main class="doc">
    ${coverHtml}
    ${pagesHtml}
  </main>
</body>
</html>`;
}

export function exportToHtml(state: ProjectState): void {
  const fullHtml = buildDocumentHtml(state, false);
  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, `${safeFileName(state.title, 'story')}.html`);
}

const fontCssCache = new Map<string, string>();

const GOOGLE_FONT_URLS: Record<string, string> = {
  Amiri: 'https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&display=swap',
  'Noto Naskh Arabic': 'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap',
  'IBM Plex Sans Arabic': 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap',
  Tajawal: 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&display=swap',
  Cairo: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap',
};

function extractPrimaryFontName(fontFamily: string): string {
  return (fontFamily || "'Amiri', serif").split(',')[0].replace(/['"]/g, '').trim() || 'Amiri';
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read font blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Fetches Google Font @font-face CSS and inlines woff2 font files as data URIs
 * so html-to-image's SVG <foreignObject> renders crisp Arabic shaping without CORS issues.
 */
async function getEmbeddedFontCss(fontName: string): Promise<string> {
  const key = fontName || 'Amiri';
  if (fontCssCache.has(key)) {
    return fontCssCache.get(key)!;
  }

  const targetFonts = Array.from(new Set([key, 'IBM Plex Sans Arabic']));
  const cssBlocks: string[] = [];

  for (const name of targetFonts) {
    const url = GOOGLE_FONT_URLS[name];
    if (!url) continue;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const cssText = await res.text();

      // Match @font-face blocks and keep only arabic & latin subsets (smaller + faster)
      const blockRegex = /(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*\{[^}]+\}/g;
      const matches = Array.from(cssText.matchAll(blockRegex));
      const keptBlocks = matches
        .filter((m) => {
          const subset = (m[1] || '').toLowerCase();
          return !subset || subset.includes('arabic') || subset === 'latin';
        })
        .map((m) => m[0]);

      const sourceBlocks = keptBlocks.length > 0 ? keptBlocks : matches.map((m) => m[0]);
      const inlinedBlocks = await Promise.all(
        sourceBlocks.map(async (block) => {
          const urlMatches = Array.from(block.matchAll(/url\((https:\/\/[^)'"]+)\)/g));
          let out = block;
          for (const um of urlMatches) {
            const fontUrl = um[1];
            try {
              const fontRes = await fetch(fontUrl);
              if (!fontRes.ok) continue;
              const dataUrl = await blobToDataUrl(await fontRes.blob());
              out = out.replace(fontUrl, dataUrl);
            } catch {
              // Skip individual unreachable font file
            }
          }
          return out;
        })
      );

      cssBlocks.push(...inlinedBlocks);
    } catch {
      // Offline or blocked font fetch — safely skip and rely on local fonts
    }
  }

  const merged = cssBlocks.join('\n');
  fontCssCache.set(key, merged);
  return merged;
}

function applyInlineTypography(root: HTMLElement): void {
  root.querySelectorAll('p').forEach((el) => {
    const p = el as HTMLElement;
    p.style.margin = '0 0 0.75em 0';
  });
  root.querySelectorAll('h1').forEach((el) => {
    const h = el as HTMLElement;
    h.style.fontSize = '1.65em';
    h.style.fontWeight = '700';
    h.style.textAlign = 'center';
    h.style.margin = '0.7em 0 0.6em 0';
    h.style.lineHeight = '1.4';
  });
  root.querySelectorAll('h2').forEach((el) => {
    const h = el as HTMLElement;
    h.style.fontSize = '1.3em';
    h.style.fontWeight = '700';
    h.style.margin = '0.8em 0 0.45em 0';
    h.style.lineHeight = '1.45';
  });
  root.querySelectorAll('blockquote').forEach((el) => {
    const b = el as HTMLElement;
    b.style.borderInlineStart = '2px solid #888880';
    b.style.paddingInline = '18px';
    b.style.paddingBlock = '8px';
    b.style.margin = '16px 20px';
    b.style.color = '#555550';
    b.style.fontStyle = 'italic';
  });
  root.querySelectorAll('.scene-break').forEach((el) => {
    const s = el as HTMLElement;
    s.style.textAlign = 'center';
    s.style.margin = '1.5em 0';
    s.style.letterSpacing = '0.5em';
    s.style.color = '#666660';
    s.style.fontSize = '0.9em';
  });
}

export async function exportToPdf(
  state: ProjectState,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const isEn = state.settings.language === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const lang = isEn ? 'en' : 'ar';
  const pageSize = state.settings.pageSize || 'A4';
  const mmDims = PAGE_DIMENSIONS_MM[pageSize] || PAGE_DIMENSIONS_MM.A4;
  const layout = getPageLayoutPx(pageSize, state.settings.marginCm || 2.5);
  const fontFamily = state.settings.fontFamily || "'Amiri', serif";
  const fontName = extractPrimaryFontName(fontFamily);
  const fontSize = state.settings.fontSize || 20;
  const lineHeight = state.settings.lineHeight || '1.8';
  const safeTitle = (state.title || (isEn ? 'Untitled Novel' : 'رواية بلا عنوان')).trim();

  // Wait for active browser fonts first
  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((r) => window.setTimeout(r, 1200)),
      ]);
    }
  } catch {
    // ignore
  }

  const fontEmbedCSS = await getEmbeddedFontCss(fontName);
  const totalSheets = state.pages.length + 1; // cover + story pages

  // Isolated offscreen staging container using plain hex colors only (safe from Tailwind v4 oklch/color-mix)
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  stage.style.position = 'fixed';
  stage.style.left = '-10000px';
  stage.style.top = '0';
  stage.style.width = `${layout.pageWidth}px`;
  stage.style.height = `${layout.pageHeight}px`;
  stage.style.overflow = 'hidden';
  stage.style.backgroundColor = '#ffffff';
  stage.style.zIndex = '-1';
  stage.style.pointerEvents = 'none';
  document.body.appendChild(stage);

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [mmDims.width, mmDims.height],
      compress: true,
    });

    const captureOpts = {
      width: layout.pageWidth,
      height: layout.pageHeight,
      pixelRatio: 2,
      quality: 0.94,
      backgroundColor: '#ffffff',
      cacheBust: false,
      ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
    };

    const captureSheet = async (sheetEl: HTMLElement): Promise<string> => {
      stage.innerHTML = '';
      stage.appendChild(sheetEl);
      // Let browser lay out glyphs before capture
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      return toJpeg(sheetEl, captureOpts);
    };

    // 1. Cover page
    onProgress?.(1, totalSheets);
    const coverEl = document.createElement('div');
    coverEl.setAttribute('dir', dir);
    coverEl.setAttribute('lang', lang);
    coverEl.style.width = `${layout.pageWidth}px`;
    coverEl.style.height = `${layout.pageHeight}px`;
    coverEl.style.backgroundColor = '#ffffff';
    coverEl.style.color = '#161614';
    coverEl.style.display = 'flex';
    coverEl.style.flexDirection = 'column';
    coverEl.style.alignItems = 'center';
    coverEl.style.justifyContent = 'center';
    coverEl.style.padding = `${layout.headerHeight}px ${layout.paddingX}px ${layout.footerHeight}px ${layout.paddingX}px`;
    coverEl.style.boxSizing = 'border-box';
    coverEl.style.textAlign = 'center';
    coverEl.style.fontFamily = fontFamily;

    const coverTitle = document.createElement('h1');
    coverTitle.textContent = safeTitle;
    coverTitle.style.fontSize = `${Math.round(fontSize * 2.1)}px`;
    coverTitle.style.fontWeight = '700';
    coverTitle.style.lineHeight = '1.4';
    coverTitle.style.margin = '0 0 22px 0';
    coverTitle.style.color = '#161614';

    const coverDivider = document.createElement('div');
    coverDivider.style.width = '120px';
    coverDivider.style.height = '1px';
    coverDivider.style.backgroundColor = '#c8c7c0';
    coverDivider.style.margin = '0 auto 18px auto';

    const coverMeta = document.createElement('div');
    coverMeta.textContent = isEn
      ? `${state.pages.length} ${state.pages.length === 1 ? 'page' : 'pages'} · ${pageSize}`
      : `عدد الصفحات: ${state.pages.length} · ${pageSize}`;
    coverMeta.style.fontFamily = "'IBM Plex Sans Arabic', 'Tajawal', sans-serif";
    coverMeta.style.fontSize = '13px';
    coverMeta.style.color = '#5e5e58';

    coverEl.appendChild(coverTitle);
    coverEl.appendChild(coverDivider);
    coverEl.appendChild(coverMeta);

    const coverImg = await captureSheet(coverEl);
    pdf.addImage(coverImg, 'JPEG', 0, 0, mmDims.width, mmDims.height, undefined, 'FAST');

    // 2. Story pages — exact match to fixed-size editor layout
    for (let idx = 0; idx < state.pages.length; idx++) {
      onProgress?.(idx + 2, totalSheets);
      const page = state.pages[idx];

      const sheetEl = document.createElement('div');
      sheetEl.setAttribute('dir', dir);
      sheetEl.setAttribute('lang', lang);
      sheetEl.style.width = `${layout.pageWidth}px`;
      sheetEl.style.height = `${layout.pageHeight}px`;
      sheetEl.style.backgroundColor = '#ffffff';
      sheetEl.style.color = '#161614';
      sheetEl.style.display = 'flex';
      sheetEl.style.flexDirection = 'column';
      sheetEl.style.boxSizing = 'border-box';
      sheetEl.style.overflow = 'hidden';
      sheetEl.style.paddingLeft = `${layout.paddingX}px`;
      sheetEl.style.paddingRight = `${layout.paddingX}px`;

      // Header band matching editor page height reserved above body
      const headerEl = document.createElement('div');
      headerEl.style.height = `${layout.headerHeight}px`;
      headerEl.style.flexShrink = '0';
      headerEl.style.display = 'flex';
      headerEl.style.alignItems = 'flex-end';
      headerEl.style.justifyContent = 'center';
      headerEl.style.paddingBottom = '10px';
      headerEl.style.boxSizing = 'border-box';

      if (page.title && page.title.trim()) {
        const titleEl = document.createElement('div');
        titleEl.textContent = page.title.trim();
        titleEl.style.fontFamily = fontFamily;
        titleEl.style.fontSize = `${Math.round(fontSize * 0.8)}px`;
        titleEl.style.color = '#5e5e58';
        titleEl.style.borderBottom = '1px solid #e6e5df';
        titleEl.style.paddingBottom = '4px';
        titleEl.style.width = '100%';
        titleEl.style.textAlign = 'center';
        headerEl.appendChild(titleEl);
      }

      // Body band — exact same contentHeight, paddingTop & typography as editor-surface
      const bodyEl = document.createElement('div');
      bodyEl.style.height = `${layout.contentHeight}px`;
      bodyEl.style.maxHeight = `${layout.contentHeight}px`;
      bodyEl.style.paddingTop = '16px';
      bodyEl.style.boxSizing = 'border-box';
      bodyEl.style.flexShrink = '0';
      bodyEl.style.overflow = 'hidden';
      bodyEl.style.fontFamily = fontFamily;
      bodyEl.style.fontSize = `${fontSize}px`;
      bodyEl.style.lineHeight = String(lineHeight);
      bodyEl.style.textAlign = 'start';
      bodyEl.style.wordWrap = 'break-word';
      bodyEl.style.overflowWrap = 'break-word';
      bodyEl.style.color = '#161614';
      bodyEl.innerHTML = sanitizeEditorHtml(page.html || '');
      applyInlineTypography(bodyEl);

      // Footer band — page number centered inside bottom margin
      const footerEl = document.createElement('div');
      footerEl.style.height = `${layout.footerHeight}px`;
      footerEl.style.flexShrink = '0';
      footerEl.style.display = 'flex';
      footerEl.style.alignItems = 'center';
      footerEl.style.justifyContent = 'center';
      footerEl.style.fontFamily = "'IBM Plex Sans Arabic', 'Tajawal', sans-serif";
      footerEl.style.fontSize = '12px';
      footerEl.style.color = '#7b7b73';
      footerEl.textContent = `— ${idx + 1} —`;

      sheetEl.appendChild(headerEl);
      sheetEl.appendChild(bodyEl);
      sheetEl.appendChild(footerEl);

      const pageImg = await captureSheet(sheetEl);
      pdf.addPage([mmDims.width, mmDims.height], 'portrait');
      pdf.addImage(pageImg, 'JPEG', 0, 0, mmDims.width, mmDims.height, undefined, 'FAST');
    }

    const pdfBlob = pdf.output('blob');
    downloadBlob(pdfBlob, `${safeFileName(state.title, 'story')}.pdf`);
  } finally {
    stage.remove();
  }
}

function detectNodeAlignment(node: Node): 'right' | 'center' | 'justify' | 'left' {
  let cur: HTMLElement | null = node.nodeType === 1 ? (node as HTMLElement) : node.parentElement;
  while (cur) {
    const align = cur.style?.textAlign?.toLowerCase() || '';
    if (align === 'center' || align === 'justify' || align === 'left' || align === 'right') {
      return align;
    }
    cur = cur.parentElement;
  }
  return 'right';
}

interface RunStyle {
  size: number;
  bold: boolean;
  italics: boolean;
  underline: boolean;
  color: string;
}

function extractInlineRuns(
  node: Node,
  baseOpts: { fontName: string; size: number; bold?: boolean; italics?: boolean; color?: string }
): TextRun[] {
  const runs: TextRun[] = [];

  function walk(n: Node, style: RunStyle) {
    if (n.nodeType === 3) {
      const txt = n.nodeValue || '';
      if (!txt) return;
      runs.push(
        new TextRun({
          text: txt,
          font: { name: baseOpts.fontName, cs: baseOpts.fontName },
          size: style.size,
          bold: style.bold,
          italics: style.italics,
          underline: style.underline ? {} : undefined,
          color: style.color,
          rightToLeft: true,
        })
      );
      return;
    }
    if (n.nodeType !== 1) return;

    const el = n as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (tag === 'BR') {
      runs.push(new TextRun({ break: 1, rightToLeft: true }));
      return;
    }

    const nextStyle: RunStyle = { ...style };
    if (tag === 'B' || tag === 'STRONG') nextStyle.bold = true;
    if (tag === 'I' || tag === 'EM') nextStyle.italics = true;
    if (tag === 'U') nextStyle.underline = true;

    const fw = el.style?.fontWeight;
    if (fw && (fw === 'bold' || parseInt(fw, 10) >= 600)) nextStyle.bold = true;
    if (el.style?.fontStyle === 'italic') nextStyle.italics = true;
    if (el.style?.textDecoration?.includes('underline')) nextStyle.underline = true;

    Array.from(el.childNodes).forEach((child) => walk(child, nextStyle));
  }

  walk(node, {
    size: baseOpts.size,
    bold: !!baseOpts.bold,
    italics: !!baseOpts.italics,
    underline: false,
    color: baseOpts.color || '1F2328',
  });

  return runs;
}

export async function exportToDocx(state: ProjectState): Promise<void> {
  const marginTwips = Math.round((state.settings.marginCm || 2.5) * 567);
  const isA5 = state.settings.pageSize === 'A5';
  const pageWidth = isA5 ? 8391 : 11906;
  const pageHeight = isA5 ? 11906 : 16838;

  const rawFont = (state.settings.fontFamily || "'Amiri', serif").split(',')[0].replace(/['"]/g, '').trim();
  const fontName = rawFont || 'Amiri';
  const uiFont = 'IBM Plex Sans Arabic';
  const fontSizeHalfPt = Math.round((state.settings.fontSize || 20) * 1.4);
  const lineSpacingTwips = Math.round((parseFloat(state.settings.lineHeight) || 1.8) * 240);
  const workTitle = (state.title || 'رواية بلا عنوان').trim();

  const alignMap = {
    right: AlignmentType.RIGHT,
    center: AlignmentType.CENTER,
    left: AlignmentType.LEFT,
    justify: AlignmentType.JUSTIFIED,
  };

  const children: Paragraph[] = [
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { before: 1400, after: 240 },
      children: [
        new TextRun({
          text: workTitle,
          font: { name: fontName, cs: fontName },
          size: fontSizeHalfPt + 20,
          bold: true,
          color: '141414',
          rightToLeft: true,
        }),
      ],
    }),
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, space: 12, color: 'B8B8B8' },
      },
      children: [
        new TextRun({
          text: `عدد الصفحات: ${state.pages.length}`,
          font: { name: uiFont, cs: uiFont },
          size: 20,
          color: '5A5A5A',
          rightToLeft: true,
        }),
      ],
    }),
  ];

  state.pages.forEach((page) => {
    children.push(new Paragraph({ children: [new PageBreak()] }));

    if (page.title && page.title.trim()) {
      children.push(
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.CENTER,
          spacing: { before: 120, after: 320 },
          shading: { type: ShadingType.CLEAR, fill: 'F5F5F5' },
          children: [
            new TextRun({
              text: page.title.trim(),
              bold: true,
              font: { name: fontName, cs: fontName },
              size: fontSizeHalfPt + 8,
              color: '141414',
              rightToLeft: true,
            }),
          ],
        })
      );
    }

    const temp = document.createElement('div');
    temp.innerHTML = sanitizeEditorHtml(page.html || '');
    const blocks = temp.childNodes.length ? Array.from(temp.childNodes) : [];
    let hasContent = false;

    blocks.forEach((node) => {
      if (node.nodeType === 3) {
        const txt = (node.nodeValue || '').trim();
        if (!txt) return;
        hasContent = true;
        children.push(
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.RIGHT,
            spacing: { line: lineSpacingTwips, after: 160 },
            children: [
              new TextRun({
                text: txt,
                font: { name: fontName, cs: fontName },
                size: fontSizeHalfPt,
                color: '1F2328',
                rightToLeft: true,
              }),
            ],
          })
        );
        return;
      }

      if (node.nodeType !== 1) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      const isBreak = el.classList?.contains('scene-break');
      const alignKey = detectNodeAlignment(el);
      const alignment = isBreak || tag === 'H1' ? AlignmentType.CENTER : alignMap[alignKey];

      if (isBreak) {
        hasContent = true;
        children.push(
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 240 },
            children: [
              new TextRun({
                text: (el.textContent || '* * *').trim(),
                font: { name: uiFont, cs: uiFont },
                size: fontSizeHalfPt,
                color: '666666',
                rightToLeft: true,
              }),
            ],
          })
        );
        return;
      }

      const isH1 = tag === 'H1';
      const isH2 = tag === 'H2';
      const isQuote = tag === 'BLOCKQUOTE';
      const runs = extractInlineRuns(el, {
        fontName,
        size: isH1 ? fontSizeHalfPt + 10 : isH2 ? fontSizeHalfPt + 5 : fontSizeHalfPt,
        bold: isH1 || isH2,
        italics: isQuote,
        color: isQuote ? '4A4A4A' : '1F2328',
      });

      if (runs.length === 0) return;
      hasContent = true;

      const indentVal =
        !isH1 && !isH2 && !isQuote && el.style?.textIndent && el.style.textIndent !== '0px'
          ? { firstLine: 480 }
          : undefined;

      children.push(
        new Paragraph({
          bidirectional: true,
          alignment,
          indent: indentVal,
          spacing: {
            line: lineSpacingTwips,
            before: isH1 ? 260 : isH2 ? 200 : 0,
            after: isH1 ? 220 : isQuote ? 180 : 160,
          },
          border: isQuote
            ? { right: { style: BorderStyle.SINGLE, size: 18, space: 10, color: '8A8A8A' } }
            : undefined,
          children: runs,
        })
      );
    });

    if (!hasContent) {
      children.push(
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: '', rightToLeft: true })],
        })
      );
    }
  });

  const doc = new Document({
    creator: 'محرر القصص والروايات',
    title: workTitle,
    sections: [
      {
        properties: {
          page: {
            size: { width: pageWidth, height: pageHeight },
            margin: { top: marginTwips, bottom: marginTwips, left: marginTwips, right: marginTwips },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: workTitle,
                    font: { name: uiFont, cs: uiFont },
                    size: 18,
                    color: '7A7A7A',
                    rightToLeft: true,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'صفحة ', font: { name: uiFont, cs: uiFont }, size: 18, color: '7A7A7A', rightToLeft: true }),
                  new TextRun({ children: [PageNumber.CURRENT], font: { name: uiFont, cs: uiFont }, size: 18, color: '7A7A7A' }),
                  new TextRun({ text: ' من ', font: { name: uiFont, cs: uiFont }, size: 18, color: '7A7A7A', rightToLeft: true }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: { name: uiFont, cs: uiFont }, size: 18, color: '7A7A7A' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${safeFileName(state.title, 'story')}.docx`);
}
