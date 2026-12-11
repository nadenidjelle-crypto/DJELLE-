import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <>
            <Download className="h-4 w-4 text-emerald-400" />
            <span>Installer sur Android</span>
          </>
        ) : (
          <>
            <Smartphone className="h-4 w-4 text-emerald-400" />
            <span>App Android</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Installer MATCH BOT PRO sur Android"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden" />

            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-zinc-950">
                  Installer MATCH BOT PRO
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Utilisez MATCH BOT PRO en plein écran comme une application native sur votre téléphone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-zinc-700">
                <li>
                  1. Touchez le bouton <strong>Partager</strong> dans la barre Safari.
                </li>
                <li>
                  2. Faites défiler et touchez <strong>Sur l&apos;écran d&apos;accueil</strong>.
                </li>
                <li>
                  3. Validez avec <strong>Ajouter</strong>.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-zinc-700">
                <li>
                  1. Ouvrez ce lien dans <strong>Google Chrome</strong> sur votre téléphone Android (hors aperçu intégré).
                </li>
                <li>
                  2. Touchez le menu <strong>⋮</strong> en haut à droite puis{' '}
                  <strong>Installer l&apos;application</strong> (ou <strong>Ajouter à l&apos;écran d&apos;accueil</strong>).
                </li>
                <li>
                  3. L&apos;icône <strong>MatchBot Pro</strong> apparaît directement sur votre écran Android.
                </li>
              </ol>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Lien Preview copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copier le lien pour Android</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-50"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
