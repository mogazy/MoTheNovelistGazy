import { TranslationDict } from '../i18n';

interface ConfirmModalProps {
  t: TranslationDict;
  message: string | null;
  onResolve: (confirmed: boolean) => void;
}

export function ConfirmModal({ t, message, onResolve }: ConfirmModalProps) {
  if (!message) return null;

  return (
    <div
      className="overlay-backdrop fixed inset-0 z-[90] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onResolve(false);
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="surface-panel p-5 max-w-sm w-full space-y-5 modal-enter"
        style={{ boxShadow: 'var(--drawer-shadow)' }}
      >
        <p className="text-sm leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onResolve(false)}
            className="btn-secondary py-1.5 px-4 text-xs"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => onResolve(true)}
            className="btn-primary py-1.5 px-4 text-xs"
            style={{
              backgroundColor: 'var(--danger-text)',
              borderColor: 'var(--danger-text)',
              color: '#ffffff',
            }}
          >
            {t.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-enter fixed bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium z-[100] pointer-events-none whitespace-nowrap"
      style={{
        backgroundColor: 'var(--text-main)',
        color: 'var(--bg-paper)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.22)',
      }}
    >
      {message}
    </div>
  );
}
