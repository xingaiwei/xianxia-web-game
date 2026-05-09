import type { ReactElement } from 'react';
import { useToastStore } from '../stores/toastStore';

export function Toaster(): ReactElement {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className="xx-toaster" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`xx-toast xx-toast--${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
