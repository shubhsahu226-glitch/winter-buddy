import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, pushToast: showToast }}>
      {children}
      <div className="wb-toast-wrap" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="wb-toast">
            {t.type === 'success' && <CheckCircle2 size={18} color="#34d399" />}
            {t.type === 'error' && <AlertTriangle size={18} color="#fb7185" />}
            {t.type === 'info' && <Info size={18} color="#7dd3fc" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
