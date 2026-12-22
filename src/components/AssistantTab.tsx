import { useState } from 'react';
import { Send, Trash2, Settings, Loader2 } from 'lucide-react';
import { AssistantEntry, EditorSettings } from '../types';
import { TranslationDict } from '../i18n';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface AssistantTabProps {
  t: TranslationDict;
  settings: EditorSettings;
  history: AssistantEntry[];
  loading: boolean;
  onAsk: (question: string) => Promise<boolean>;
  onClearHistory: () => void;
  onOpenSettings: () => void;
}

export function AssistantTab({
  t,
  settings,
  history,
  loading,
  onAsk,
  onClearHistory,
  onOpenSettings,
}: AssistantTabProps) {
  const [question, setQuestion] = useState('');
  const configured = Boolean(settings.apiKey && settings.model);

  const handleSubmit = async () => {
    const q = question.trim();
    if (!q || loading) return;
    const ok = await onAsk(q);
    if (ok) setQuestion('');
  };

  return (
    <section className="max-w-4xl mx-auto">
      <div
        className="pb-4 mb-6 border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="text-xl font-bold tracking-tight mb-1">{t.assistantHeading}</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {t.assistantDesc}
        </p>
      </div>

      <div className="surface-panel p-5 mb-6 space-y-3">
        <textarea
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.assistantPlaceholder}
          className="field-control text-sm"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              handleSubmit();
            }
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs flex flex-wrap items-center gap-2" style={{ color: 'var(--text-muted)' }}>
            {configured ? (
              <span>
                {t.providerLabel}{' '}
                <strong className="font-semibold text-[var(--text-main)]">{settings.provider}</strong>
                {' · '}
                {t.modelLabel}{' '}
                <strong className="font-semibold text-[var(--text-main)]">{settings.model}</strong>
              </span>
            ) : (
              <>
                <span>{t.apiIncomplete}</span>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 underline underline-offset-4 text-[var(--text-main)] font-medium cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{t.configureInSettings}</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button type="button" onClick={onClearHistory} className="btn-ghost text-xs">
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.clearHistory}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !question.trim()}
              className="btn-primary py-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{loading ? t.searching : t.sendQuestion}</span>
            </button>
          </div>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="surface-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {t.noQuestionsYet}
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((item, idx) => (
            <article key={`${item.time}-${idx}`} className="surface-panel p-5 space-y-3">
              <div
                className="flex items-start justify-between gap-3 pb-2.5 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <h3 className="font-bold text-sm leading-snug">
                  {t.yourQuestion} {item.q}
                </h3>
                <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                  {item.time}
                </span>
              </div>
              <div className="text-sm whitespace-pre-wrap leading-relaxed">{item.a}</div>
              <div className="markdown-body text-sm leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {item.a}
                </ReactMarkdown>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
