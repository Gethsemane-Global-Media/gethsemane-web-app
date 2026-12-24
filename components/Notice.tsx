import React, { useEffect, useRef } from 'react';

/** Moves the keyboard to what it holds, so Escape reaches that and not the player under it, and gives it back after. */
export const Overlay: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    holder.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div ref={holder} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
};

interface NoticeProps {
  title: string;
  children: React.ReactNode;
  actions: { label: string; onPress: () => void }[];
  closeLabel?: string;
  onClose: () => void;
}

/** A short message over the page. The first action is the main one. */
export const Notice: React.FC<NoticeProps> = ({ title, children, actions, closeLabel = 'Not now', onClose }) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const button = 'min-h-[48px] w-full rounded-full px-5 text-[15px] font-semibold cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';
  return (
    <Overlay>
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-neutral-950/60 p-4 sm:items-center" onClick={onClose}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notice-title"
          className="player-sheet mb-[env(safe-area-inset-bottom)] w-full max-w-sm rounded-[28px] bg-white p-6 text-brand-dark shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <h2 id="notice-title" className="text-xl font-semibold leading-snug [text-wrap:balance]">{title}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-brand-neutral">{children}</p>
          <div className="mt-6 space-y-2">
            {actions.map((action, index) => (
              <button
                key={action.label}
                type="button"
                onClick={action.onPress}
                className={`${button} ${index === 0 ? 'bg-brand-primary text-white' : 'bg-brand-nav-active-bg text-brand-primary'}`}
              >
                {action.label}
              </button>
            ))}
            <button type="button" onClick={onClose} className={`${button} text-brand-neutral hover:bg-gray-100`}>
              {closeLabel}
            </button>
          </div>
        </div>
      </div>
    </Overlay>
  );
};
