import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as qrcode from 'qrcode';
import { CopyIcon } from './icons/CopyIcon';
import { CloseIcon } from './icons/CloseIcon';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { ShareIcon } from './icons/ShareIcon';

interface ShareModalProps {
  onClose: () => void;
  /** Link encoded in the QR code. Defaults to the current origin. */
  shareUrl?: string;
  title?: string;
  caption?: string;
  /** Text written by Copy/WhatsApp. Defaults to the caption plus the link. */
  copyText?: string;
  /** Copy puts the link alone on the clipboard, without the text around it. */
  copyLinkOnly?: boolean;
  /** Words under the QR code. Default to an invitation to the app. */
  scanLabel?: string;
  scanNote?: string;
}

const DEFAULT_CAPTION =
  'Invite someone to read the Word, follow a plan and grow with you.';

/**
 * `qrcode` is published as CommonJS: Vite's dev optimizer exposes it as a
 * default export while the Rollup build also provides the named exports, so
 * resolve whichever shape is present instead of assuming one.
 */
const qrToDataURL = (() => {
  const mod = qrcode as unknown as {
    toDataURL?: typeof qrcode.toDataURL;
    default?: { toDataURL: typeof qrcode.toDataURL };
  };
  return mod.toDataURL ?? mod.default?.toDataURL;
})();

const ShareModal: React.FC<ShareModalProps> = ({
  onClose,
  shareUrl,
  title = 'Share with friends',
  caption = DEFAULT_CAPTION,
  copyText,
  copyLinkOnly = false,
  scanLabel = 'Scan to open Gethsemane',
  scanNote,
}) => {
  const url =
    shareUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const host = url.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const message = copyText || `${caption} ${url}`;
  const toCopy = copyLinkOnly ? url : message;

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let active = true;
    if (!qrToDataURL) {
      console.error('QR renderer unavailable for the share card.');
      return;
    }
    qrToDataURL(url, {
      margin: 0,
      width: 560,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F1420', light: '#FFFFFF' },
    })
      .then((data) => {
        if (active) setQrDataUrl(data);
      })
      .catch((err) => {
        console.error('Failed to render share QR code: ', err);
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [url]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const handleCopy = useCallback(async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(toCopy);
      } else {
        const field = document.createElement('textarea');
        field.value = toCopy;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        document.execCommand('copy');
        document.body.removeChild(field);
      }
      setIsCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setIsCopied(false), 2200);
    } catch (err) {
      console.error('Failed to copy share text: ', err);
    }
  }, [toCopy]);

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: 'Gethsemane',
        // The link travels on its own, so it shouldn't be in the text as well.
        text: message.replace(url, '').trim(),
        url,
      });
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') {
        console.error('Error sharing:', err);
      }
    }
  };

  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    message
  )}`;

  const styles = `
    @keyframes share-card-in {
      from { opacity: 0; transform: translateY(14px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .animate-share-card { animation: share-card-in 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    .share-perforation {
      background-image: repeating-linear-gradient(90deg, #D7DBE2 0 6px, transparent 6px 12px);
    }
  `;

  return (
    <>
      <style>{styles}</style>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-950/60 px-5 py-8 backdrop-blur-sm"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-card-title"
      >
        <div
          className="always-light animate-share-card w-full max-w-[340px] overflow-hidden rounded-[28px] shadow-[0_30px_70px_-20px_rgba(9,13,22,0.65)]"
          onClick={(event) => event.stopPropagation()}
        >
          {/* Stub: what is being shared */}
          <div className="bg-white px-6 pb-5 pt-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brand-secondary">
                Gethsemane
              </p>
              <button
                type="button"
                onClick={onClose}
                className="-mr-2 -mt-1 rounded-full p-2 text-brand-secondary transition-colors hover:bg-brand-bg hover:text-brand-dark cursor-pointer"
                aria-label="Close share"
              >
                <CloseIcon />
              </button>
            </div>
            <h2
              id="share-card-title"
              className="mt-1 pr-2 text-[21px] font-bold leading-snug text-brand-dark"
            >
              {title}
            </h2>
            <p
              className="mt-1.5 text-[12px] leading-relaxed text-brand-secondary"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {caption}
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-full bg-brand-bg px-3 py-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-primary" />
              <span className="truncate text-[11px] font-medium text-brand-dark/70">
                {host}
              </span>
            </div>
          </div>

          <div className="share-perforation h-[1.5px] w-full" />

          {/* Body: QR + actions */}
          <div className="bg-[linear-gradient(180deg,#2B3653_0%,#1B2436_58%,#121924_100%)] px-6 pb-5 pt-6 text-white">
            <div className="mx-auto w-[168px] rounded-[22px] bg-white p-3 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.6)]">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code linking to ${host}`}
                  className="block w-full"
                />
              ) : (
                <div
                  className="aspect-square w-full animate-pulse rounded-lg bg-brand-bg"
                  aria-hidden="true"
                />
              )}
            </div>

            <p className="mt-4 text-center text-[15px] font-semibold leading-snug">
              {scanLabel}
            </p>
            <p className="mt-1 text-center text-[11.5px] leading-relaxed text-white/65">
              {scanNote ?? (
                <>
                  Invite a friend to{' '}
                  <span className="font-semibold text-brand-accent">{host}</span>
                </>
              )}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[12.5px] font-semibold transition-all cursor-pointer ${
                  isCopied
                    ? 'bg-brand-primary text-white'
                    : 'bg-white text-brand-dark hover:bg-brand-bg'
                }`}
              >
                {isCopied ? (
                  <span>Copied!</span>
                ) : (
                  <>
                    <CopyIcon />
                    <span>Copy link</span>
                  </>
                )}
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/25 bg-brand-white/10 px-3 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-brand-white/20"
              >
                <WhatsAppIcon size={15} />
                <span>WhatsApp</span>
              </a>
            </div>

            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="mx-auto mt-3 flex items-center gap-1.5 text-[11px] font-medium text-white/55 transition-colors hover:text-white/85 cursor-pointer"
              >
                <ShareIcon size={13} />
                <span>More options</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default ShareModal;
