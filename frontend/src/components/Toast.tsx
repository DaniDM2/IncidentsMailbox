import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

const TOAST_DURATION_MS = 4000;

type ToastItem = {
  id: string;
  message: string;
};

type ToastContextValue = {
  showSuccess: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idPrefix = useId();

  const showSuccess = useCallback(
    (message: string) => {
      setToasts((current) => [
        ...current,
        { id: `${idPrefix}-${Date.now()}-${current.length}`, message },
      ]);
    },
    [idPrefix],
  );

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showSuccess }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-20 right-4 z-[1200] flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastMessage
            key={toast.id}
            toast={toast}
            onDismiss={() => dismiss(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastMessage({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: () => void;
}) {
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    timeoutRef.current = window.setTimeout(onDismiss, TOAST_DURATION_MS);
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, [onDismiss]);

  return (
    <div
      role="status"
      aria-label={toast.message}
      className="pointer-events-auto flex items-start gap-3 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 shadow-sm"
    >
      <p className="flex-1 text-sm font-semibold text-[var(--ok)]">
        {toast.message}
      </p>
      <button
        type="button"
        aria-label="Cerrar notificación"
        onClick={onDismiss}
        className="text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
      >
        ×
      </button>
    </div>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}
