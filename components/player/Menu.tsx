import React, { useEffect, useRef, useState } from 'react';

export interface MenuItem {
  label: string;
  selected?: boolean;
  onSelect: () => void;
}

interface Props {
  /** What the button is for, read out by screen readers. */
  label: string;
  title: string;
  button: React.ReactNode;
  items: MenuItem[];
  className?: string;
  align?: 'left' | 'center' | 'right';
}

/** A button that opens a short list of choices above it. */
export const Menu: React.FC<Props> = ({ label, title, button, items, className = '', align = 'center' }) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const options = list.current?.querySelectorAll<HTMLButtonElement>('button');
    const chosen = list.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
    (chosen ?? options?.[0])?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return;
    event.stopPropagation();
    if (event.key === 'Escape') {
      close();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const options = [...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    options[(at + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus();
  };

  const place = { left: 'left-0', center: 'left-1/2 -translate-x-1/2', right: 'right-0' }[align];

  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={title}
        onClick={() => setOpen(!open)}
        className={className}
      >
        {button}
      </button>
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={title}
          className={`absolute bottom-full z-10 mb-2 w-max min-w-[11rem] rounded-2xl border border-gray-200 bg-white p-1.5 text-brand-dark shadow-xl ${place}`}
        >
          <p className="px-3 pb-1 pt-1.5 text-xs font-medium text-brand-neutral">{title}</p>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitemradio"
              aria-checked={Boolean(item.selected)}
              onClick={() => {
                item.onSelect();
                close();
              }}
              className={`flex min-h-[40px] w-full items-center justify-between gap-6 rounded-xl px-3 text-left text-sm hover:bg-brand-nav-active-bg focus-visible:bg-brand-nav-active-bg ${
                item.selected ? 'font-semibold text-brand-primary' : ''
              }`}
            >
              {item.label}
              {item.selected && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
