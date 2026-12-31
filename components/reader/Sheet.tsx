import React, { useEffect } from 'react';
import { CloseIcon } from '../icons/CloseIcon';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** A panel from the bottom of the reader, over a dimmed page. */
export const Sheet: React.FC<SheetProps> = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 lg:items-center lg:pl-64" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="reader-sheet flex max-h-[85vh] w-full max-w-md flex-col rounded-t-[28px] border border-reader-border bg-reader-bg text-reader-text shadow-2xl lg:max-w-xl lg:rounded-[28px]"
      >
        <header className="flex shrink-0 items-center justify-between px-6 pb-2 pt-5">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="-mr-2 p-2 text-reader-muted cursor-pointer" aria-label="Close">
            <CloseIcon size={20} />
          </button>
        </header>
        <div className="overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">{children}</div>
      </section>
    </div>
  );
};
