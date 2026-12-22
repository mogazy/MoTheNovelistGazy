import { useState } from 'react';
import { Plus, Pencil, Trash2, Star, X } from 'lucide-react';
import { NoteItem, genId } from '../types';
import { TranslationDict } from '../i18n';

interface NotesTabProps {
  t: TranslationDict;
  notes: NoteItem[];
  onSave: (item: NoteItem) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function NotesTab({ t, notes, onSave, onDelete, onNotify }: NotesTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<NoteItem>({
    id: '',
    title: '',
    important: false,
    content: '',
  });

  const openForm = (item?: NoteItem) => {
    setDraft(item ? { ...item } : { id: '', title: '', important: false, content: '' });
    setFormOpen(true);
  };

  const submit = () => {
    const title = draft.title.trim();
    if (!title) {
      onNotify(t.noteTitleRequired);
      return;
    }
    onSave({
      id: draft.id || genId(),
      title,
      important: draft.important,
      content: draft.content.trim(),
    });
    setFormOpen(false);
  };

  const sorted = [...notes].sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0));

  return (
    <section className="max-w-4xl mx-auto">
      <div
        className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-6 border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t.notesHeading}</h2>
          <p className="text-sm mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {t.notesCount(notes.length)}
          </p>
        </div>

        <button type="button" onClick={() => openForm()} className="btn-primary py-2">
          <Plus className="w-4 h-4" />
          <span>{t.addNote}</span>
        </button>
      </div>

      {formOpen && (
        <div className="surface-panel p-5 sm:p-6 mb-6 space-y-4 modal-enter">
          <div
            className="flex items-center justify-between pb-3 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="font-bold text-base">{draft.id ? t.editNote : t.newNote}</h3>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost p-1.5 text-xs">
              <X className="w-4 h-4" />
              <span>{t.cancel}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {t.noteTitle}
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder={t.noteTitlePlaceholder}
                className="field-control"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-sm pb-2">
              <input
                type="checkbox"
                checked={draft.important}
                onChange={(e) => setDraft({ ...draft, important: e.target.checked })}
                className="w-4 h-4 accent-[var(--accent)]"
              />
              <span>{t.noteImportant}</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.noteDetails}
            </label>
            <textarea
              rows={4}
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              {t.cancel}
            </button>
            <button type="button" onClick={submit} className="btn-primary">
              {t.saveNote}
            </button>
          </div>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="surface-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {t.notesEmpty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sorted.map((n) => (
            <article key={n.id} className="surface-panel p-5 flex flex-col gap-2.5">
              <div
                className="flex items-start justify-between gap-2 pb-2.5 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="min-w-0">
                  <h3 className="font-bold text-base flex items-center gap-2 leading-snug">
                    {n.important && (
                      <Star
                        className="w-3.5 h-3.5 shrink-0 fill-current"
                        style={{ color: 'var(--accent)' }}
                        aria-label={t.noteImportant}
                      />
                    )}
                    <span>{n.title}</span>
                  </h3>
                  {n.important && (
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t.noteImportant}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openForm(n)}
                    className="tool-btn p-1.5"
                    title={t.edit}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(n.id)}
                    className="btn-danger-ghost p-1.5"
                    title={t.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-sm whitespace-pre-wrap leading-relaxed">{n.content}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
