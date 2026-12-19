import { useState, type FormEvent } from 'react';
import { X, LogOut, Mail, Lock, User as UserIcon, CheckCircle2, Cloud, HardDrive } from 'lucide-react';
import { useLarkStore } from '@/store/useLarkStore';
import { PULSE_THEMES } from '@/types/media';
import { PulseLogo } from './PulseLogo';

export function AuthModal() {
  const {
    theme, borderStyle, authModalOpen, setAuthModalOpen,
    currentUser, signIn, signUp, signOut, playlists, items,
  } = useLarkStore();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const t = PULSE_THEMES[theme] ?? PULSE_THEMES.cars;
  const borderClass = `pulse-border-${borderStyle}`;
  const favCount = items.filter((x) => x.isFavorite).length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = mode === 'signin'
      ? await signIn(email, password)
      : await signUp(name, email, password);
    setBusy(false);
    if (res.error) setError(res.error);
    else {
      setName('');
      setEmail('');
      setPassword('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xl flex items-center justify-center p-4">
      <div
        className={`relative w-full max-w-md rounded-3xl p-6 shadow-2xl flex flex-col gap-5 ${borderClass}`}
        style={{ backgroundColor: 'rgba(10, 12, 20, 0.94)' }}
      >
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute right-4 top-4 p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand Logo Header */}
        <div className="flex flex-col items-center text-center gap-2 pt-1">
          <PulseLogo size={54} primary={t.primary} secondary={t.secondary} animated />
          <h2 className="text-lg font-black tracking-widest">PULSE ACCOUNT</h2>
          <p className="text-xs text-zinc-400">
            {currentUser
              ? 'Your playlists, favorites, themes & EQ are linked to this profile.'
              : 'Sign in or create an account to keep your own playlists, favorites & themes.'}
          </p>
        </div>

        {currentUser ? (
          <div className="flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-zinc-950 font-black text-lg shrink-0"
                style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
              >
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm truncate flex items-center gap-1.5">
                  {currentUser.name}
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: t.primary }} />
                </div>
                <div className="text-xs text-zinc-400 truncate">{currentUser.email}</div>
                <div className="text-[10px] mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-zinc-300">
                  {currentUser.mode === 'cloud' ? <Cloud className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                  {currentUser.mode === 'cloud' ? 'Cloud Synced' : 'Local Profile'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-lg font-black" style={{ color: t.primary }}>{playlists.length}</div>
                <div className="text-[11px] text-zinc-400">Your Playlists</div>
              </div>
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-lg font-black" style={{ color: t.secondary }}>{favCount}</div>
                <div className="text-[11px] text-zinc-400">Favorites</div>
              </div>
            </div>

            <button
              onClick={signOut}
              className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 bg-white/5 border border-white/10 rounded-full p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(null); }}
                className={`py-1.5 rounded-full cursor-pointer transition ${mode === 'signin' ? 'text-zinc-950 font-bold' : 'text-zinc-400'}`}
                style={mode === 'signin' ? { background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` } : undefined}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(null); }}
                className={`py-1.5 rounded-full cursor-pointer transition ${mode === 'signup' ? 'text-zinc-950 font-bold' : 'text-zinc-400'}`}
                style={mode === 'signup' ? { background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` } : undefined}
              >
                Create Account
              </button>
            </div>

            {mode === 'signup' && (
              <div className="relative">
                <UserIcon className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Display Name"
                  required
                  className="w-full bg-white/5 border border-white/15 rounded-xl pl-10 pr-3 py-2.5 text-xs outline-none focus:border-white/35"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                required
                className="w-full bg-white/5 border border-white/15 rounded-xl pl-10 pr-3 py-2.5 text-xs outline-none focus:border-white/35"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                required
                className="w-full bg-white/5 border border-white/15 rounded-xl pl-10 pr-3 py-2.5 text-xs outline-none focus:border-white/35"
              />
            </div>

            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl text-zinc-950 text-xs font-black tracking-wide cursor-pointer shadow-lg mt-1"
              style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 20px ${t.glow}` }}
            >
              {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In to Pulse' : 'Create My Account'}
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              className="text-xs text-zinc-400 hover:text-white py-1 cursor-pointer"
            >
              Continue as Guest
            </button>
          </form>
        )}
      </div>
    </div>
  );
}