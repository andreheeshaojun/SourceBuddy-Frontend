import { useState, useCallback, useEffect, type ReactElement } from 'react';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

let _showToast: ((message: string, type?: ToastType) => void) | null = null;

/** Call this anywhere to show a toast. Works after <ToastContainer /> mounts. */
export function showToast(message: string, type: ToastType = 'success') {
  if (_showToast) _showToast(message, type);
}

/** Hook that returns a showToast function scoped to the component. */
export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  let counter = 0;

  const show = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + counter++;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  return { toasts, showToast: show };
}

const icons: Record<ToastType, ReactElement> = {
  success: <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />,
  error:   <XCircle     size={16} className="text-red-500 shrink-0" />,
  info:    <Info        size={16} className="text-blue-500 shrink-0" />,
};

const borders: Record<ToastType, string> = {
  success: 'border-l-emerald-500',
  error:   'border-l-red-500',
  info:    'border-l-blue-500',
};

interface ToastContainerProps {
  toasts: ToastItem[];
  dismiss: (id: number) => void;
}

export function ToastContainer({ toasts, dismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-3 bg-white rounded-lg shadow-lg border border-slate-200 border-l-4 ${borders[t.type]} px-4 py-3 min-w-[280px] max-w-[380px] animate-in slide-in-from-right-4 fade-in duration-200`}
        >
          {icons[t.type]}
          <p className="text-sm text-slate-700 flex-1">{t.message}</p>
          <button
            onClick={() => dismiss(t.id)}
            className="text-slate-400 hover:text-slate-600 transition-colors ml-1"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Self-contained toast system that registers the global showToast helper. */
export function GlobalToastProvider() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const show = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    _showToast = show;
    return () => { _showToast = null; };
  }, [show]);

  const dismiss = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  return <ToastContainer toasts={toasts} dismiss={dismiss} />;
}
