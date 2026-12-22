import { useEffect, useRef, type ReactNode } from 'react';

interface PanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A cream panel with a wooden sign, opened over the office. */
export function Panel({ title, onClose, children }: PanelProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="panel"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sign">{title}</div>
      <button type="button" className="panel-close" onClick={onClose} aria-label="Close">×</button>
      <div className="panel-box">
        {children}
        <div className="panel-end">
          <button type="button" className="btn btn-alt" onClick={onClose}>Back to the office</button>
        </div>
      </div>
    </dialog>
  );
}
