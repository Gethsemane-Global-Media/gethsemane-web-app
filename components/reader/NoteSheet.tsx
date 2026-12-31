import React, { useRef, useState } from 'react';
import { Bookmark, Note } from '../../types';
import { deleteNote, saveNote } from '../../hooks/useReader';
import { formatVerses } from '../../utils/verses';
import { Sheet } from './Sheet';

interface NoteSheetProps {
  verses: Bookmark[];
  note?: Note;
  onClose: () => void;
}

export const NoteSheet: React.FC<NoteSheetProps> = ({ verses, note, onClose }) => {
  const [draft, setDraft] = useState(note?.text ?? '');
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  const wrapSelection = (mark: string) => {
    const field = fieldRef.current;
    if (!field) return;
    const { selectionStart: start, selectionEnd: end } = field;
    setDraft(draft.slice(0, start) + mark + draft.slice(start, end) + mark + draft.slice(end));
    window.setTimeout(() => {
      field.focus();
      field.setSelectionRange(start + mark.length, end + mark.length);
    }, 0);
  };

  const formatButton = 'h-10 w-10 rounded-xl border border-reader-border bg-reader-surface cursor-pointer';

  return (
    <Sheet title={note ? 'Edit note' : 'Add a note'} onClose={onClose}>
      <p className="text-sm text-reader-muted">{formatVerses(verses)}</p>
      <textarea
        ref={fieldRef}
        rows={6}
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label="Note"
        className="mt-3 w-full rounded-2xl border border-reader-border bg-reader-surface p-4 text-reader-text focus:outline-none focus:ring-2 focus:ring-reader-accent"
      />
      <div className="mt-3 flex items-center gap-2">
        <button onClick={() => wrapSelection('**')} className={`${formatButton} font-bold`} aria-label="Bold">B</button>
        <button onClick={() => wrapSelection('*')} className={`${formatButton} italic`} aria-label="Italic">I</button>
        <div className="flex-grow" />
        {note && (
          <button
            onClick={() => {
              deleteNote(note.id);
              onClose();
            }}
            className="rounded-full px-4 py-2.5 text-sm font-semibold text-reader-muted underline cursor-pointer"
          >
            Delete note
          </button>
        )}
        <button
          onClick={() => {
            saveNote(verses, draft.trim(), note);
            onClose();
          }}
          disabled={!draft.trim()}
          className="rounded-full bg-reader-accent px-5 py-2.5 text-sm font-semibold text-reader-on-accent disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          Save note
        </button>
      </div>
    </Sheet>
  );
};
