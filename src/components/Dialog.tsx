import { useEffect, useRef } from 'react';

/** A small message over the page. Escape, a tap outside it, and anything given `close` all shut it. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: (close: () => void) => React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && close()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(27rem,calc(100vw-2rem))] overflow-auto rounded-lg bg-page p-0 text-ink backdrop:bg-ink/50"
    >
      <div className="p-5 sm:p-7">
        <h2 id="dialog-title" className="text-3xl">
          {title}
        </h2>
        {children(close)}
      </div>
    </dialog>
  );
}
