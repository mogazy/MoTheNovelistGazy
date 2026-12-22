export type ThemeMode = 'bw' | 'sepia' | 'dark';
export type SurfaceStyle = 'modern' | 'classic' | 'glass';
export type AppLanguage = 'ar' | 'en';
export type TabName = 'write' | 'characters' | 'scenes' | 'notes' | 'assistant' | 'file';
export type RefTabName = 'chars' | 'scenes' | 'notes';
export type AIProvider = 'gemini' | 'openai' | 'claude';
export type ExportPageSize = 'A4' | 'A5';

export interface StoryPage {
  id: string;
  title: string;
  html: string;
}

export interface CharacterItem {
  id: string;
  name: string;
  aliases: string;
  appearance: string;
  voice: string;
  notes: string;
}

export interface SceneItem {
  id: string;
  title: string;
  pageIndex: string; // '' when unlinked, otherwise stringified 0-based index
  summary: string;
}

export interface NoteItem {
  id: string;
  title: string;
  important: boolean;
  content: string;
}

export interface AssistantEntry {
  q: string;
  a: string;
  time: string;
}

export interface EditorSettings {
  theme: ThemeMode;
  surfaceStyle: SurfaceStyle;
  language: AppLanguage;
  fontFamily: string;
  fontSize: number;
  lineHeight: string;
  pageSize: ExportPageSize;
  marginCm: number;
  provider: AIProvider;
  apiKey: string;
  model: string;
  availableModels: string[];
  grammarPrompt: string;
  assistantPrompt: string;
}

export interface ProjectState {
  title: string;
  pages: StoryPage[];
  currentPageIndex: number;
  characters: CharacterItem[];
  scenes: SceneItem[];
  notes: NoteItem[];
  assistantHistory: AssistantEntry[];
  settings: EditorSettings;
}

export const STORAGE_KEY = 'minimal_arabic_story_editor_v1';

export const DEFAULT_GRAMMAR_PROMPT =
  'أنت أستاذ وبروفيسور لغة اي لغة بالعالم متخصص في التحرير الأدبي. افحص النص المحدّد التالي فقط، واستخرج الأخطاء النحوية والإملائية واللغوية ومواطن الخلل في الصياغة إن وجدت، مع شرح سبب كل خطأ واقتراح التصحيح المناسب بدقة وبأسلوب هادئ وواضح.';

export const DEFAULT_ASSISTANT_PROMPT =
  'أنت مساعد تحرير وبحث دقيق داخل عمل روائي. أجب عن سؤال الكاتب بالاعتماد فقط على المحتوى المرفق (الصفحات، الشخصيات، المشاهد، الملاحظات). يُشترط عليك ذكر مصدر كل معلومة بوضوح (مثل: صفحة 1، بطاقة الشخصية فلان، مشهد كذا، ملاحظة كذا). إذا لم ترد المعلومة في النص فأخبر الكاتب بذلك صراحة ولا تخمن.';

export const FONT_OPTIONS = [
  { value: "'Amiri', serif", label: 'أميري (نسخ أدبي)' },
  { value: "'Noto Naskh Arabic', serif", label: 'نوتو نسخ عربي' },
  { value: "'IBM Plex Sans Arabic', sans-serif", label: 'آي بي إم بلكس' },
  { value: "'Tajawal', sans-serif", label: 'تجوال (واضح)' },
  { value: "'Cairo', sans-serif", label: 'القاهرة' },
];

export const FONT_SIZE_OPTIONS = [16, 18, 20, 22, 24, 28];

export const LINE_HEIGHT_OPTIONS = ['1.2', '1.5', '1.8', '2.2'];

// Physical page dimensions (ISO 216) in mm and CSS px at 96 DPI (1mm = 3.77952756px)
export const PAGE_DIMENSIONS_MM: Record<ExportPageSize, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
};

export const PAGE_DIMENSIONS_PX: Record<ExportPageSize, { width: number; height: number }> = {
  A4: { width: 794, height: 1123 },
  A5: { width: 559, height: 794 },
};

export interface PageLayoutPx {
  pageWidth: number;
  pageHeight: number;
  paddingX: number;
  headerHeight: number;
  footerHeight: number;
  contentWidth: number;
  contentHeight: number;
}

export function getPageLayoutPx(pageSize: ExportPageSize, marginCm: number): PageLayoutPx {
  const dims = PAGE_DIMENSIONS_PX[pageSize] || PAGE_DIMENSIONS_PX.A4;
  const clampedCm = Math.max(1, Math.min(5, Number.isFinite(marginCm) ? marginCm : 2.5));
  const rawMarginPx = Math.round(clampedCm * 37.7952756);
  const paddingX = Math.min(rawMarginPx, Math.floor(dims.width * 0.28));
  const headerHeight = Math.max(58, Math.min(rawMarginPx, Math.floor(dims.height * 0.14)));
  const footerHeight = Math.max(46, Math.min(Math.round(rawMarginPx * 0.8), Math.floor(dims.height * 0.1)));
  return {
    pageWidth: dims.width,
    pageHeight: dims.height,
    paddingX,
    headerHeight,
    footerHeight,
    contentWidth: dims.width - paddingX * 2,
    contentHeight: dims.height - headerHeight - footerHeight,
  };
}

export function genId(): string {
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

export function createDefaultSettings(): EditorSettings {
  return {
    theme: 'bw',
    surfaceStyle: 'modern',
    language: 'ar',
    fontFamily: "'Amiri', serif",
    fontSize: 20,
    lineHeight: '1.8',
    pageSize: 'A4',
    marginCm: 2.5,
    provider: 'gemini',
    apiKey: '',
    model: '',
    availableModels: [],
    grammarPrompt: DEFAULT_GRAMMAR_PROMPT,
    assistantPrompt: DEFAULT_ASSISTANT_PROMPT,
  };
}

export function createInitialState(): ProjectState {
  return {
    title: 'رواية بلا عنوان',
    pages: [{ id: genId(), title: '', html: '' }],
    currentPageIndex: 0,
    characters: [],
    scenes: [],
    notes: [],
    assistantHistory: [],
    settings: createDefaultSettings(),
  };
}
