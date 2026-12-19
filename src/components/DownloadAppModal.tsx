import { useEffect, useState } from 'react';
import { X, Download, Smartphone, Monitor, CheckCircle2, Sparkles } from 'lucide-react';
import { useLarkStore } from '@/store/useLarkStore';
import { PULSE_THEMES } from '@/types/media';
import { PulseLogo } from './PulseLogo';

// Paste your direct GitHub Releases / Google Drive links here when ready:
const WINDOWS_EXE_URL = (import.meta.env.VITE_WINDOWS_EXE_URL as string | undefined) || '';
const ANDROID_APK_URL = (import.meta.env.VITE_ANDROID_APK_URL as string | undefined) || '';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function useIsWebOnly(): boolean {
  const [isWebOnly, setIsWebOnly] = useState(false);

  useEffect(() => {
    const check = () => {
      const isElectron =
        Boolean(window.larkDesktop) || /electron/i.test(navigator.userAgent);
      const isNativeApp =
        'Capacitor' in window ||
        'Cordova' in window ||
        window.location.protocol === 'file:' ||
        window.location.protocol === 'capacitor:';
      const inRegularBrowserTab = window.matchMedia('(display-mode: browser)').matches;
      const isInstalledPwa =
        !inRegularBrowserTab ||
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;

      setIsWebOnly(!isElectron && !isNativeApp && !isInstalledPwa);
    };

    check();
    const mq = window.matchMedia('(display-mode: browser)');
    mq.addEventListener('change', check);
    window.addEventListener('appinstalled', check);
    return () => {
      mq.removeEventListener('change', check);
      window.removeEventListener('appinstalled', check);
    };
  }, []);

  return isWebOnly;
}

export function DownloadAppModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { theme, borderStyle } = useLarkStore();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      onClose();
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [onClose]);

  if (!open) return null;

  const t = PULSE_THEMES[theme] ?? PULSE_THEMES.cars;
  const borderClass = `pulse-border-${borderStyle}`;

  const handleInstantInstall = async () => {
    setNotice(null);
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      setInstallPrompt(null);
      return;
    }
    setNotice('In your browser menu (⋮ or Share ↑), tap "Add to Home Screen" or "Install App" to install Pulse.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xl flex items-center justify-center p-4">
      <div
        className={`relative w-full max-w-md rounded-3xl p-6 shadow-2xl flex flex-col gap-5 ${borderClass}`}
        style={{ backgroundColor: 'rgba(10, 12, 20, 0.94)' }}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center gap-2 pt-1">
          <PulseLogo size={52} primary={t.primary} secondary={t.secondary} animated />
          <h2 className="text-lg font-black tracking-wider">GET PULSE APP</h2>
          <p className="text-xs text-zinc-400">
            Install Pulse on your phone or download the standalone Windows desktop app.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={() => void handleInstantInstall()}
            className="w-full p-4 rounded-2xl text-left flex items-center gap-3.5 cursor-pointer transition hover:scale-[1.01] text-zinc-950 font-bold shadow-lg"
            style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 22px ${t.glow}` }}
          >
            <div className="w-10 h-10 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
              {installed ? <CheckCircle2 className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black">
                {installed ? 'Pulse Installed!' : 'Install Mobile / Desktop App'}
              </div>
              <div className="text-[11px] opacity-80 font-medium">
                Android, iPhone &amp; Chrome — Standalone App Window
              </div>
            </div>
          </button>

          {WINDOWS_EXE_URL ? (
            <a
              href={WINDOWS_EXE_URL}
              target="_blank"
              rel="noreferrer"
              className="w-full p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 flex items-center gap-3.5 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0" style={{ color: t.primary }}>
                <Monitor className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white">Download for Windows (.exe)</div>
                <div className="text-[11px] text-zinc-400">64-bit Installer • Auto-Scans Music &amp; Videos</div>
              </div>
              <Download className="w-4 h-4 text-zinc-300 shrink-0" />
            </a>
          ) : (
            <button
              onClick={() => setNotice('Upload release/Pulse Setup 0.0.0.exe to GitHub Releases and set WINDOWS_EXE_URL in DownloadAppModal.tsx.')}
              className="w-full p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 flex items-center gap-3.5 text-left cursor-pointer transition"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0" style={{ color: t.primary }}>
                <Monitor className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white">Windows Desktop (.exe)</div>
                <div className="text-[11px] text-zinc-400">Built in release/ • Link direct URL to enable 1-click download</div>
              </div>
              <Download className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>
          )}

          {ANDROID_APK_URL && (
            <a
              href={ANDROID_APK_URL}
              target="_blank"
              rel="noreferrer"
              className="w-full p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 flex items-center gap-3.5 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0" style={{ color: t.secondary }}>
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white">Download Android (.apk)</div>
                <div className="text-[11px] text-zinc-400">Direct Android package</div>
              </div>
              <Download className="w-4 h-4 text-zinc-300 shrink-0" />
            </a>
          )}
        </div>

        {notice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-[11px] text-zinc-200 leading-relaxed">
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}