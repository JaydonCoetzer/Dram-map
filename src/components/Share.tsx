import { Check, ShareNetwork } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';

/** The public address of a page of this site. */
export const pageUrl = (path = '') => new URL(import.meta.env.BASE_URL + path, window.location.origin).href;

/** Opens the phone's own share sheet, with WhatsApp and email in it. Elsewhere it copies the text. */
export function ShareButton({
  title,
  text = '',
  url,
  label = 'Share',
  className = '',
}: {
  title: string;
  text?: string;
  url: string;
  label?: string;
  className?: string;
}) {
  const [said, setSaid] = useState('');
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(''), 4000);
    return () => clearTimeout(timer);
  }, [said]);

  const share = async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ title, text: text || title, url });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // They closed the share sheet.
      }
    }
    try {
      await navigator.clipboard.writeText([text || title, url].join('\n'));
      setSaid('Copied, ready to paste');
    } catch {
      setSaid("Couldn't copy. Copy the address above instead");
    }
  };

  return (
    <button type="button" className={`btn px-5 ${className}`} onClick={share}>
      {said.startsWith('Copied') ? (
        <Check size="1.2em" weight="bold" aria-hidden />
      ) : (
        <ShareNetwork size="1.3em" aria-hidden />
      )}
      <span aria-live="polite">{said || label}</span>
    </button>
  );
}
