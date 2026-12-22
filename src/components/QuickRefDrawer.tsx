import { useState } from 'react';
import { X, Plus, Pencil, Trash2, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import {
  AppLanguage,
  CharacterItem,
  NoteItem,
  RefTabName,
  SceneItem,
  StoryPage,
  genId,
} from '../types';
import { TranslationDict } from '../i18n';

interface QuickRefDrawerProps {
  t: TranslationDict;
  language: AppLanguage;
  open: boolean;
  pages: StoryPage[];
  characters: CharacterItem[];
  scenes: SceneItem[];
  notes: NoteItem[];
  onClose: () => void;
  onSaveCharacter: (item: CharacterItem) => void;
  onDeleteCharacter: (id: string) => void;
  onSaveScene: (item: SceneItem) => void;
  onDeleteScene: (id: string) => void;
  onSaveNote: (item: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onGoToPage: (pageIndex: number) => void;
  onNotify: (msg: string) => void;
}

export function QuickRefDrawer({
  t,
  language,
  open,
  pages,
  characters,
  scenes,
  notes,
  onClose,
  onSaveCharacter,
  onDeleteCharacter,
  onSaveScene,
  onDeleteScene,
  onSaveNote,
  onDeleteNote,
  onGoToPage,
  onNotify,
}: QuickRefDrawerProps) {
  const isLtr = language === 'en';
  const [activeRef, setActiveRef] = useState<RefTabName>('chars');

  const [charFormOpen, setCharFormOpen] = useState(false);
  const [charDraft, setCharDraft] = useState<CharacterItem>({
    id: '',
    name: '',
    aliases: '',
    appearance: '',
    voice: '',
    notes: '',
  });

  const [sceneFormOpen, setSceneFormOpen] = useState(false);
  const [sceneDraft, setSceneDraft] = useState<SceneItem>({
    id: '',
    title: '',
    pageIndex: '',
    summary: '',
  });

  const [noteFormOpen, setNoteFormOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState<NoteItem>({
    id: '',
    title: '',
    important: false,
    content: '',
  });

  const openCharEditor = (item?: CharacterItem) => {
    setCharDraft(
      item ? { ...item } : { id: '', name: '', aliases: '', appearance: '', voice: '', notes: '' }
    );
    setCharFormOpen(true);
  };

  const submitChar = () => {
    const name = charDraft.name.trim();
    if (!name) {
      onNotify(t.charNameRequired);
      return;
    }
    onSaveCharacter({
      ...charDraft,
      id: charDraft.id || genId(),
      name,
      aliases: charDraft.aliases.trim(),
      appearance: charDraft.appearance.trim(),
      voice: charDraft.voice.trim(),
      notes: charDraft.notes.trim(),
    });
    setCharFormOpen(false);
  };

  const openSceneEditor = (item?: SceneItem) => {
    setSceneDraft(item ? { ...item } : { id: '', title: '', pageIndex: '', summary: '' });
    setSceneFormOpen(true);
  };

  const submitScene = () => {
    const title = sceneDraft.title.trim();
    if (!title) {
      onNotify(t.sceneTitleRequired);
      return;
    }
    onSaveScene({
      ...sceneDraft,
      id: sceneDraft.id || genId(),
      title,
      summary: sceneDraft.summary.trim(),
    });
    setSceneFormOpen(false);
  };

  const openNoteEditor = (item?: NoteItem) => {
    setNoteDraft(item ? { ...item } : { id: '', title: '', important: false, content: '' });
    setNoteFormOpen(true);
  };

  const submitNote = () => {
    const title = noteDraft.title.trim();
    if (!title) {
      onNotify(t.noteTitleRequired);
      return;
    }
    onSaveNote({
      ...noteDraft,
      id: noteDraft.id || genId(),
      title,
      content: noteDraft.content.trim(),
    });
    setNoteFormOpen(false);
  };

  const tabs: { id: RefTabName; label: string; count: number }[] = [
    { id: 'chars', label: t.characters, count: characters.length },
    { id: 'scenes', label: t.scenes, count: scenes.length },
    { id: 'notes', label: t.notes, count: notes.length },
  ];

  const sortedNotes = [...notes].sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0));

  return (
    <aside
      id="ref-sidebar"
      aria-label={t.quickRef}
      className={`drawer-panel fixed top-0 ${
        isLtr ? 'right-0 border-l' : 'left-0 border-r'
      } h-screen w-[330px] max-w-[90vw] z-[58] flex flex-col transition-transform duration-200 ${
        open ? 'translate-x-0' : isLtr ? 'translate-x-full' : '-translate-x-full'
      }`}
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div
        className="flex items-center justify-between px-4 py-3.5 border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h3 className="text-sm font-bold">{t.quickRef}</h3>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t.quickRefSubtitle}
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn-ghost p-2" aria-label={t.hide}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        className="px-4 py-3 border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-lg"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {tabs.map((tab) => {
            const active = activeRef === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveRef(tab.id)}
                className="py-1.5 px-1 text-[11px] rounded-md transition-all cursor-pointer whitespace-nowrap truncate"
                style={{
                  backgroundColor: active ? 'var(--bg-paper)' : 'transparent',
                  color: active ? 'var(--text-main)' : 'var(--text-muted)',
                  fontWeight: active ? 600 : 500,
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {tab.label} <span className="tabular-nums opacity-70">({tab.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
        {activeRef === 'chars' && (
          <>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openCharEditor()}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addChar}</span>
              </button>
            </div>

            {charFormOpen && (
              <div
                className="p-3 rounded-lg border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-hover)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <input
                  type="text"
                  value={charDraft.name}
                  onChange={(e) => setCharDraft({ ...charDraft, name: e.target.value })}
                  placeholder={t.charName}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={charDraft.aliases}
                  onChange={(e) => setCharDraft({ ...charDraft, aliases: e.target.value })}
                  placeholder={t.charAliasesShort}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={charDraft.appearance}
                  onChange={(e) => setCharDraft({ ...charDraft, appearance: e.target.value })}
                  placeholder={t.charAppearanceShort}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={charDraft.voice}
                  onChange={(e) => setCharDraft({ ...charDraft, voice: e.target.value })}
                  placeholder={t.charVoiceShort}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={charDraft.notes}
                  onChange={(e) => setCharDraft({ ...charDraft, notes: e.target.value })}
                  placeholder={t.charNotesShort}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCharFormOpen(false)}
                    className="btn-ghost py-1 px-2.5 text-xs"
                  >
                    {t.cancel}
                  </button>
                  <button type="button" onClick={submitChar} className="btn-primary py-1 px-3 text-xs">
                    {t.save}
                  </button>
                </div>
              </div>
            )}

            {characters.length === 0 ? (
              <p className="text-center py-6 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t.charsEmptyShort}
              </p>
            ) : (
              <div>
                {characters.map((c) => (
                  <div
                    key={c.id}
                    className="py-3 first:pt-1 space-y-1 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-sm leading-snug">{c.name}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openCharEditor(c)}
                          className="tool-btn p-1"
                          title={t.edit}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCharacter(c.id)}
                          className="btn-danger-ghost p-1"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {c.aliases && (
                      <p style={{ color: 'var(--text-muted)' }}>
                        {t.charAliasesPrefix} {c.aliases}
                      </p>
                    )}
                    {(c.notes || c.appearance) && (
                      <p className="whitespace-pre-wrap leading-relaxed opacity-90">
                        {c.notes || c.appearance}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeRef === 'scenes' && (
          <>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openSceneEditor()}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addScene}</span>
              </button>
            </div>

            {sceneFormOpen && (
              <div
                className="p-3 rounded-lg border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-hover)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <input
                  type="text"
                  value={sceneDraft.title}
                  onChange={(e) => setSceneDraft({ ...sceneDraft, title: e.target.value })}
                  placeholder={t.sceneTitle}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <select
                  value={sceneDraft.pageIndex}
                  onChange={(e) => setSceneDraft({ ...sceneDraft, pageIndex: e.target.value })}
                  className="field-control py-1.5 px-2.5 text-xs"
                >
                  <option value="">{t.unlinkedPage}</option>
                  {pages.map((p, idx) => (
                    <option key={p.id} value={String(idx)}>
                      {t.pageLabel(idx + 1)}
                      {p.title ? ` — ${p.title}` : ''}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  value={sceneDraft.summary}
                  onChange={(e) => setSceneDraft({ ...sceneDraft, summary: e.target.value })}
                  placeholder={t.sceneSummaryShort}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSceneFormOpen(false)}
                    className="btn-ghost py-1 px-2.5 text-xs"
                  >
                    {t.cancel}
                  </button>
                  <button type="button" onClick={submitScene} className="btn-primary py-1 px-3 text-xs">
                    {t.save}
                  </button>
                </div>
              </div>
            )}

            {scenes.length === 0 ? (
              <p className="text-center py-6 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t.scenesEmptyShort}
              </p>
            ) : (
              <div>
                {scenes.map((s, idx) => (
                  <div
                    key={s.id}
                    className="py-3 first:pt-1 space-y-1.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-sm leading-snug">
                        <span className="tabular-nums opacity-60">{idx + 1}.</span> {s.title}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openSceneEditor(s)}
                          className="tool-btn p-1"
                          title={t.edit}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteScene(s.id)}
                          className="btn-danger-ghost p-1"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {s.pageIndex !== '' && s.pageIndex !== undefined && (
                      <button
                        type="button"
                        onClick={() => onGoToPage(parseInt(s.pageIndex, 10))}
                        className="inline-flex items-center gap-1 text-xs underline underline-offset-4 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>{t.pageLabel(parseInt(s.pageIndex, 10) + 1)}</span>
                        {isLtr ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowUpLeft className="w-3 h-3" />
                        )}
                      </button>
                    )}
                    {s.summary && (
                      <p className="whitespace-pre-wrap leading-relaxed opacity-90">{s.summary}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeRef === 'notes' && (
          <>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openNoteEditor()}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addNote}</span>
              </button>
            </div>

            {noteFormOpen && (
              <div
                className="p-3 rounded-lg border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-hover)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <input
                  type="text"
                  value={noteDraft.title}
                  onChange={(e) => setNoteDraft({ ...noteDraft, title: e.target.value })}
                  placeholder={t.noteTitle}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <label className="flex items-center gap-2 cursor-pointer py-0.5">
                  <input
                    type="checkbox"
                    checked={noteDraft.important}
                    onChange={(e) => setNoteDraft({ ...noteDraft, important: e.target.checked })}
                    className="accent-[var(--accent)]"
                  />
                  <span>{t.noteImportant}</span>
                </label>
                <textarea
                  rows={3}
                  value={noteDraft.content}
                  onChange={(e) => setNoteDraft({ ...noteDraft, content: e.target.value })}
                  placeholder={t.noteDetails}
                  className="field-control py-1.5 px-2.5 text-xs"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setNoteFormOpen(false)}
                    className="btn-ghost py-1 px-2.5 text-xs"
                  >
                    {t.cancel}
                  </button>
                  <button type="button" onClick={submitNote} className="btn-primary py-1 px-3 text-xs">
                    {t.save}
                  </button>
                </div>
              </div>
            )}

            {sortedNotes.length === 0 ? (
              <p className="text-center py-6 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t.notesEmptyShort}
              </p>
            ) : (
              <div>
                {sortedNotes.map((n) => (
                  <div
                    key={n.id}
                    className="py-3 first:pt-1 space-y-1 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-sm leading-snug">
                        {n.title}
                        {n.important && (
                          <span
                            className={`text-xs font-normal ${isLtr ? 'ml-1.5' : 'mr-1.5'}`}
                            style={{ color: 'var(--text-muted)' }}
                          >
                            · {t.noteImportant}
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openNoteEditor(n)}
                          className="tool-btn p-1"
                          title={t.edit}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(n.id)}
                          className="btn-danger-ghost p-1"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {n.content && (
                      <p className="whitespace-pre-wrap leading-relaxed opacity-90">{n.content}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
