import { useState } from 'react';
import { Plus, Pencil, Trash2, ArrowUpLeft, ArrowUpRight, X } from 'lucide-react';
import { AppLanguage, SceneItem, StoryPage, genId } from '../types';
import { TranslationDict } from '../i18n';

interface ScenesTabProps {
  t: TranslationDict;
  language: AppLanguage;
  scenes: SceneItem[];
  pages: StoryPage[];
  onSave: (item: SceneItem) => void;
  onDelete: (id: string) => void;
  onGoToPage: (pageIndex: number) => void;
  onNotify: (msg: string) => void;
}

export function ScenesTab({
  t,
  language,
  scenes,
  pages,
  onSave,
  onDelete,
  onGoToPage,
  onNotify,
}: ScenesTabProps) {
  const isLtr = language === 'en';
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<SceneItem>({
    id: '',
    title: '',
    pageIndex: '',
    summary: '',
  });

  const openForm = (item?: SceneItem) => {
    setDraft(item ? { ...item } : { id: '', title: '', pageIndex: '', summary: '' });
    setFormOpen(true);
  };

  const submit = () => {
    const title = draft.title.trim();
    if (!title) {
      onNotify(t.sceneTitleRequired);
      return;
    }
    onSave({
      id: draft.id || genId(),
      title,
      pageIndex: draft.pageIndex,
      summary: draft.summary.trim(),
    });
    setFormOpen(false);
  };

  return (
    <section className="max-w-4xl mx-auto">
      <div
        className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-6 border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t.scenesHeading}</h2>
          <p className="text-sm mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {t.scenesCount(scenes.length)}
          </p>
        </div>

        <button type="button" onClick={() => openForm()} className="btn-primary py-2">
          <Plus className="w-4 h-4" />
          <span>{t.addScene}</span>
        </button>
      </div>

      {formOpen && (
        <div className="surface-panel p-5 sm:p-6 mb-6 space-y-4 modal-enter">
          <div
            className="flex items-center justify-between pb-3 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="font-bold text-base">{draft.id ? t.editScene : t.newScene}</h3>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost p-1.5 text-xs">
              <X className="w-4 h-4" />
              <span>{t.cancel}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {t.sceneTitle}
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder={t.sceneTitlePlaceholder}
                className="field-control"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {t.scenePageLink}
              </label>
              <select
                value={draft.pageIndex}
                onChange={(e) => setDraft({ ...draft, pageIndex: e.target.value })}
                className="field-control"
              >
                <option value="">{t.unlinkedPage}</option>
                {pages.map((p, idx) => (
                  <option key={p.id} value={String(idx)}>
                    {t.pageLabel(idx + 1)}
                    {p.title ? ` — ${p.title}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.sceneSummary}
            </label>
            <textarea
              rows={3}
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              {t.cancel}
            </button>
            <button type="button" onClick={submit} className="btn-primary">
              {t.saveScene}
            </button>
          </div>
        </div>
      )}

      {scenes.length === 0 ? (
        <div className="surface-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {t.scenesEmpty}
        </div>
      ) : (
        <div className="space-y-3">
          {scenes.map((s, idx) => {
            const linkedIdx =
              s.pageIndex !== '' && s.pageIndex !== undefined ? parseInt(s.pageIndex, 10) : null;
            return (
              <article key={s.id} className="surface-panel p-5 space-y-2.5">
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <h3 className="font-bold text-base">
                      <span className={`tabular-nums opacity-55 ${isLtr ? 'mr-1.5' : 'ml-1.5'}`}>
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {s.title}
                    </h3>
                    {linkedIdx !== null && !Number.isNaN(linkedIdx) && (
                      <button
                        type="button"
                        onClick={() => onGoToPage(linkedIdx)}
                        className="inline-flex items-center gap-1 text-xs underline underline-offset-4 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>{t.goToPage(linkedIdx + 1)}</span>
                        {isLtr ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpLeft className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openForm(s)}
                      className="tool-btn p-1.5"
                      title={t.edit}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(s.id)}
                      className="btn-danger-ghost p-1.5"
                      title={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {s.summary && <p className="text-sm whitespace-pre-wrap leading-relaxed">{s.summary}</p>}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
