import { useState } from 'react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import { AppLanguage, CharacterItem, genId } from '../types';
import { TranslationDict } from '../i18n';

interface CharactersTabProps {
  t: TranslationDict;
  language: AppLanguage;
  characters: CharacterItem[];
  onSave: (item: CharacterItem) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function CharactersTab({
  t,
  language,
  characters,
  onSave,
  onDelete,
  onNotify,
}: CharactersTabProps) {
  const isLtr = language === 'en';
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<CharacterItem>({
    id: '',
    name: '',
    aliases: '',
    appearance: '',
    voice: '',
    notes: '',
  });

  const openForm = (item?: CharacterItem) => {
    setDraft(
      item ? { ...item } : { id: '', name: '', aliases: '', appearance: '', voice: '', notes: '' }
    );
    setFormOpen(true);
  };

  const submit = () => {
    const name = draft.name.trim();
    if (!name) {
      onNotify(t.charNameRequired);
      return;
    }
    onSave({
      id: draft.id || genId(),
      name,
      aliases: draft.aliases.trim(),
      appearance: draft.appearance.trim(),
      voice: draft.voice.trim(),
      notes: draft.notes.trim(),
    });
    setFormOpen(false);
  };

  const q = query.trim().toLowerCase();
  const filtered = characters.filter(
    (c) =>
      !q ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.aliases || '').toLowerCase().includes(q) ||
      (c.appearance || '').toLowerCase().includes(q) ||
      (c.voice || '').toLowerCase().includes(q) ||
      (c.notes || '').toLowerCase().includes(q)
  );

  return (
    <section className="max-w-4xl mx-auto">
      <div
        className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-6 border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t.charsHeading}</h2>
          <p className="text-sm mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {t.charsCount(characters.length)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className={`w-4 h-4 absolute ${
                isLtr ? 'left-3' : 'right-3'
              } top-1/2 -translate-y-1/2 pointer-events-none`}
              style={{ color: 'var(--text-soft)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.charsSearchPlaceholder}
              className={`field-control ${isLtr ? 'pl-9' : 'pr-9'} py-2 w-48 sm:w-60 text-sm`}
            />
          </div>
          <button type="button" onClick={() => openForm()} className="btn-primary py-2">
            <Plus className="w-4 h-4" />
            <span>{t.addChar}</span>
          </button>
        </div>
      </div>

      {formOpen && (
        <div className="surface-panel p-5 sm:p-6 mb-6 space-y-4 modal-enter">
          <div
            className="flex items-center justify-between pb-3 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="font-bold text-base">{draft.id ? t.editChar : t.newChar}</h3>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost p-1.5 text-xs">
              <X className="w-4 h-4" />
              <span>{t.cancel}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {t.charName}
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder={t.charNamePlaceholder}
                className="field-control"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {t.charAliases}
              </label>
              <input
                type="text"
                value={draft.aliases}
                onChange={(e) => setDraft({ ...draft, aliases: e.target.value })}
                placeholder={t.charAliasesPlaceholder}
                className="field-control"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.charAppearance}
            </label>
            <textarea
              rows={2}
              value={draft.appearance}
              onChange={(e) => setDraft({ ...draft, appearance: e.target.value })}
              className="field-control"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.charVoice}
            </label>
            <textarea
              rows={2}
              value={draft.voice}
              onChange={(e) => setDraft({ ...draft, voice: e.target.value })}
              placeholder={t.charVoicePlaceholder}
              className="field-control"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {t.charNotes}
            </label>
            <textarea
              rows={3}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder={t.charNotesPlaceholder}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              {t.cancel}
            </button>
            <button type="button" onClick={submit} className="btn-primary">
              {t.saveChar}
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="surface-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {characters.length === 0 ? t.charsEmpty : t.charsNoMatch}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <article key={c.id} className="surface-panel p-5 flex flex-col gap-3">
              <div
                className="flex items-start justify-between gap-2 pb-3 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="min-w-0">
                  <h3 className="font-bold text-base leading-snug">{c.name}</h3>
                  {c.aliases && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t.charAliasesPrefix} {c.aliases}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openForm(c)}
                    className="tool-btn p-1.5"
                    title={t.edit}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(c.id)}
                    className="btn-danger-ghost p-1.5"
                    title={t.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed">
                {c.appearance && (
                  <div>
                    <span className="text-xs font-semibold block mb-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t.charAppearanceShort}
                    </span>
                    <p className="whitespace-pre-wrap">{c.appearance}</p>
                  </div>
                )}
                {c.voice && (
                  <div>
                    <span className="text-xs font-semibold block mb-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t.charVoiceShort}
                    </span>
                    <p className="whitespace-pre-wrap">{c.voice}</p>
                  </div>
                )}
                {c.notes && (
                  <div>
                    <span className="text-xs font-semibold block mb-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t.charNotesShort}
                    </span>
                    <p className="whitespace-pre-wrap">{c.notes}</p>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
