import React, { useState } from 'react';
import { Download, Share, PlusSquare, MoreVertical, X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface InstallGuideModalProps {
  isIOS: boolean;
  onClose: () => void;
}

const InstallGuideModal: React.FC<InstallGuideModalProps> = ({ isIOS, onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-guide-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#17181C] border border-stone-200 dark:border-zinc-800 p-5 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Ícone do aplicativo Guia Sax"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl border border-stone-200 dark:border-zinc-700 shrink-0"
            />
            <div>
              <h3
                id="pwa-install-guide-title"
                className="text-base font-semibold text-stone-900 dark:text-zinc-50"
              >
                Instalar Guia Sax
              </h3>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {isIOS ? 'iPhone e iPad (Safari)' : 'Adicionar à tela inicial'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar instruções"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-3 text-sm text-stone-700 dark:text-zinc-300">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Toque no botão{' '}
                <strong className="inline-flex items-center gap-1 text-stone-900 dark:text-zinc-100">
                  <Share className="w-3.5 h-3.5" /> Compartilhar
                </strong>{' '}
                na barra do Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Role as opções e toque em{' '}
                <strong className="inline-flex items-center gap-1 text-stone-900 dark:text-zinc-100">
                  <PlusSquare className="w-3.5 h-3.5" /> Adicionar à Tela de Início
                </strong>
                .
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Confirme tocando em <strong className="text-stone-900 dark:text-zinc-100">Adicionar</strong> no canto superior direito.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-stone-700 dark:text-zinc-300">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Toque no menu do navegador{' '}
                <strong className="inline-flex items-center gap-0.5 text-stone-900 dark:text-zinc-100">
                  <MoreVertical className="w-3.5 h-3.5" /> (três pontinhos)
                </strong>
                .
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Selecione <strong className="text-stone-900 dark:text-zinc-100">Instalar aplicativo</strong> ou{' '}
                <strong className="text-stone-900 dark:text-zinc-100">Adicionar à tela inicial</strong>.
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-stone-900 dark:bg-amber-500 text-white dark:text-zinc-950 text-sm font-semibold hover:bg-stone-800 dark:hover:bg-amber-400 transition-colors cursor-pointer"
        >
          Entendi
        </button>
      </div>
    </div>
  );
};

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  // Show when browser supports native prompt, or on any mobile/iOS device so users always have guided install
  if (!isInstallable && !isIOS && !isMobile) {
    return null;
  }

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
        onClick={handleClick}
        aria-label="Instalar aplicativo Guia Sax"
        className={`inline-flex items-center gap-1.5 rounded-xl border font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
          compact
            ? 'min-h-[38px] px-2.5 text-xs bg-amber-50 border-amber-500/70 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/60 dark:text-amber-200'
            : 'min-h-[40px] px-3.5 text-xs sm:text-sm border-amber-600/60 bg-amber-50/90 text-amber-950 hover:bg-amber-100 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Instalar' : 'Instalar App'}</span>
      </button>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
};

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('guiasax_install_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed) return null;
  if (!isInstallable && !isIOS && !isMobile) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('guiasax_install_banner_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <div className="print:hidden md:hidden mb-4 rounded-2xl bg-white dark:bg-[#17181C] border border-amber-500/40 dark:border-amber-400/35 p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Ícone Guia Sax"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl border border-stone-200 dark:border-zinc-700 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-stone-900 dark:text-zinc-50 leading-tight truncate">
              Instalar Guia Sax
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400 leading-snug">
              Abrir em tela cheia direto do celular
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstall}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-amber-700 hover:bg-amber-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-zinc-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer active:scale-[0.97]"
          >
            <Download className="w-3.5 h-3.5" />
            Instalar
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dispensar aviso de instalação"
            className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-stone-400 hover:text-stone-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="print:hidden fixed bottom-[82px] md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-stone-900 dark:bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-zinc-950 shadow-lg border border-stone-700 dark:border-amber-400"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo Offline — Transpositor e escalas ativos</span>
    </div>
  );
};
