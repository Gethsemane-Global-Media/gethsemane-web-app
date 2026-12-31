import React from 'react';
import { READER_THEMES } from '../../data/readerThemes';
import { readerThemeId, useReaderTheme } from '../../hooks/useReader';
import { Sheet } from './Sheet';

interface DisplaySheetProps {
  onClose: () => void;
  fontSizeIndex: number;
  fontSizeCount: number;
  onFontSizeChange: (index: number) => void;
}

/** Color scheme and text size. */
export const DisplaySheet: React.FC<DisplaySheetProps> = ({ onClose, fontSizeIndex, fontSizeCount, onFontSizeChange }) => {
  const current = useReaderTheme();
  const sizeButton =
    'flex h-12 flex-1 items-center justify-center rounded-2xl border border-reader-border bg-reader-surface font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-default';

  return (
    <Sheet title="Reading display" onClose={onClose}>
      <h3 className="text-sm font-medium text-reader-muted">Text size</h3>
      <div className="mt-3 flex items-center gap-3">
        <button onClick={() => onFontSizeChange(fontSizeIndex - 1)} disabled={fontSizeIndex === 0} className={`${sizeButton} text-sm`} aria-label="Decrease font size">
          A
        </button>
        <button onClick={() => onFontSizeChange(fontSizeIndex + 1)} disabled={fontSizeIndex === fontSizeCount - 1} className={`${sizeButton} text-2xl`} aria-label="Increase font size">
          A
        </button>
      </div>

      <h3 className="mt-6 text-sm font-medium text-reader-muted">Color scheme</h3>
      <div className="mt-3 grid grid-cols-3 gap-3" role="radiogroup" aria-label="Color scheme">
        {READER_THEMES.map((theme) => {
          const isCurrent = theme.id === current.id;
          return (
            <button
              key={theme.id}
              role="radio"
              aria-checked={isCurrent}
              onClick={() => readerThemeId.set(theme.id)}
              className="text-center cursor-pointer"
            >
              <span
                className="flex h-16 items-center justify-center rounded-2xl text-xl font-semibold"
                style={{
                  background: theme.bg,
                  color: theme.text,
                  boxShadow: isCurrent ? '0 0 0 3px var(--reader-accent)' : `0 0 0 1px ${current.muted}55`,
                }}
              >
                Aa
              </span>
              <span className={`mt-2 block text-xs ${isCurrent ? 'font-semibold' : 'text-reader-muted'}`}>{theme.name}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
};
