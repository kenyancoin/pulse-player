import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown, Heart, Sliders, PictureInPicture2, Play, Pause,
  SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Moon, Disc3,
} from 'lucide-react';
import { larkEngine } from '@/audio/LarkEngine';
import { useLarkStore } from '@/store/useLarkStore';
import { PULSE_THEMES } from '@/types/media';
import { EqualizerModal } from './EqualizerModal';

const fmt = (s: number) => (!s || isNaN(s) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

export function NowPlayingModal() {
  const {
    theme, customBgUrl, bgDim, borderStyle, items, currentId, isPlaying, currentTime, duration,
    speed, repeatMode, isShuffle, nowPlayingOpen, sleepMinutesLeft, lyricsLoading, lyricsSynced, lyricsPlain,
    setNowPlayingOpen, togglePlay, nextTrack, prevTrack, seek, setSpeed,
    cycleRepeat, toggleShuffle, toggleFavorite, setSleepTimer,
  } = useLarkStore();

  const [view, setView] = useState<'cover' | 'lyrics' | 'visualizer'>('cover');
  const [showEq, setShowEq] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  const t = PULSE_THEMES[theme] ?? PULSE_THEMES.cars;
  const activeBgImage = theme === 'custom' && customBgUrl ? customBgUrl : t.imageUrl;
  const borderClass = `pulse-border-${borderStyle}`;
  const current = items.find((x) => x.id === currentId) ?? null;

  const activeLyricIdx = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < lyricsSynced.length; i++) {
      if (lyricsSynced[i].time <= currentTime + 0.15) idx = i;
      else break;
    }
    return idx;
  }, [lyricsSynced, currentTime]);

  useEffect(() => {
    activeLyricRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeLyricIdx]);

  useEffect(() => {
    if (!nowPlayingOpen || view !== 'visualizer') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const buf = new Uint8Array(new ArrayBuffer(512));
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const w = (canvas.width = canvas.clientWidth * window.devicePixelRatio);
      const h = (canvas.height = canvas.clientHeight * window.devicePixelRatio);
      ctx.clearRect(0, 0, w, h);
      if (!larkEngine.getFreqData(buf)) return;

      const bars = 48;
      const bw = (w / bars) * 0.7;
      const gap = (w / bars) * 0.3;
      const activeTheme = PULSE_THEMES[useLarkStore.getState().theme] ?? PULSE_THEMES.cars;
      for (let i = 0; i < bars; i++) {
        const val = buf[i * 2] / 255;
        const bh = Math.max(6, val * h * 0.82);
        const grad = ctx.createLinearGradient(0, h - bh, 0, h);
        grad.addColorStop(0, activeTheme.primary);
        grad.addColorStop(1, activeTheme.secondary);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(i * (bw + gap), h - bh, bw, bh, 6);
        ctx.fill();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [nowPlayingOpen, view]);

  if (!nowPlayingOpen || !current) return null;

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between p-5 md:p-8 overflow-y-auto" style={{ backgroundColor: t.bg }}>
      {/* Picture Theme Backdrop */}
      {activeBgImage && (
        <div
          className="pointer-events-none fixed inset-0 bg-cover bg-center scale-105 blur-md"
          style={{ backgroundImage: `url(${activeBgImage})` }}
        />
      )}
      <div
        className="pointer-events-none fixed inset-0"
        style={{ background: `rgba(5, 7, 12, ${Math.min(0.92, (bgDim + 18) / 100)})` }}
      />

      {/* Header */}
      <div className="relative z-10 max-w-3xl w-full mx-auto flex items-center justify-between gap-3">
        <button
          onClick={() => setNowPlayingOpen(false)}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="flex bg-black/40 border border-white/10 rounded-full p-1 text-xs font-semibold backdrop-blur-xl">
          {(['cover', 'lyrics', 'visualizer'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setView(tab)}
              className={`px-3.5 py-1 rounded-full capitalize cursor-pointer transition ${
                view === tab ? 'text-zinc-950 font-bold' : 'text-zinc-300 hover:text-white'
              }`}
              style={view === tab ? { background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` } : undefined}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {current.kind === 'video' && (
            <button
              onClick={() => void larkEngine.togglePictureInPicture()}
              title="Floating Picture-in-Picture"
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
              style={{ color: t.primary }}
            >
              <PictureInPicture2 className="w-5 h-5" />
            </button>
          )}
          <button
            onClick={() => setShowEq(true)}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
          >
            <Sliders className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="relative z-10 max-w-3xl w-full mx-auto my-6 flex-1 flex items-center justify-center min-h-[260px]">
        {view === 'cover' && current.kind === 'audio' && (
          <div
            className={`relative w-64 h-64 md:w-80 md:h-80 rounded-3xl overflow-hidden shadow-2xl flex items-center justify-center backdrop-blur-xl ${borderClass}`}
            style={{ backgroundColor: t.surface, boxShadow: `0 25px 70px ${t.glow}` }}
          >
            {current.artworkUrl ? (
              <img src={current.artworkUrl} alt={current.title} className="w-full h-full object-cover" />
            ) : (
              <Disc3 className={`w-28 h-28 ${isPlaying ? 'animate-spin' : ''}`} style={{ color: t.primary }} />
            )}
          </div>
        )}

        {view === 'cover' && current.kind === 'video' && (
          <div className={`w-full h-[340px] rounded-2xl bg-black/40 flex items-center justify-center text-xs text-zinc-500 ${borderClass}`} />
        )}

        {view === 'lyrics' && (
          <div className={`w-full h-[340px] overflow-y-auto px-6 py-4 space-y-3 text-center rounded-3xl backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
            {lyricsLoading && <p className="text-sm text-zinc-300 pt-24">Fetching synced lyrics...</p>}
            {!lyricsLoading && lyricsSynced.length > 0 && lyricsSynced.map((l, i) => (
              <button
                key={`${l.time}-${i}`}
                ref={i === activeLyricIdx ? activeLyricRef : undefined}
                onClick={() => seek(l.time)}
                className={`block w-full py-1 transition cursor-pointer ${
                  i === activeLyricIdx ? 'text-xl font-bold scale-[1.03]' : 'text-sm text-zinc-400 hover:text-white'
                }`}
                style={i === activeLyricIdx ? { color: t.primary, textShadow: `0 0 18px ${t.glow}` } : undefined}
              >
                {l.text}
              </button>
            ))}
            {!lyricsLoading && !lyricsSynced.length && lyricsPlain && (
              <pre className="whitespace-pre-wrap font-sans text-sm text-zinc-200">{lyricsPlain}</pre>
            )}
            {!lyricsLoading && !lyricsSynced.length && !lyricsPlain && (
              <p className="text-sm text-zinc-400 pt-24">No lyrics found for this track.</p>
            )}
          </div>
        )}

        {view === 'visualizer' && (
          <canvas ref={canvasRef} className={`w-full h-[300px] rounded-3xl bg-black/40 backdrop-blur-xl ${borderClass}`} />
        )}
      </div>

      {/* Controls */}
      <div className="relative z-10 max-w-3xl w-full mx-auto flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold truncate drop-shadow">{current.title}</h2>
            <p className="text-sm text-zinc-300 truncate">{current.artist} • {current.album}</p>
          </div>
          <button onClick={() => toggleFavorite(current.id)} className="p-2 cursor-pointer">
            <Heart className={`w-6 h-6 ${current.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-zinc-300'}`} />
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-zinc-300">
          <span>{fmt(currentTime)}</span>
          <input
            type="range" min={0} max={duration || 100} step={0.1} value={currentTime}
            onChange={(e) => seek(parseFloat(e.target.value))}
            style={{ accentColor: t.primary }}
            className="flex-1 cursor-pointer"
          />
          <span>{fmt(duration)}</span>
        </div>

        <div className="flex items-center justify-between">
          <button onClick={toggleShuffle} className="p-2 cursor-pointer" style={{ color: isShuffle ? t.primary : '#d4d4d8' }}>
            <Shuffle className="w-5 h-5" />
          </button>
          <button onClick={() => void prevTrack()} className="p-2 text-zinc-100 hover:text-white cursor-pointer">
            <SkipBack className="w-7 h-7" />
          </button>
          <button
            onClick={() => void togglePlay()}
            className="w-16 h-16 rounded-full text-zinc-950 flex items-center justify-center shadow-xl cursor-pointer transition hover:scale-105"
            style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 28px ${t.glow}` }}
          >
            {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
          </button>
          <button onClick={() => void nextTrack()} className="p-2 text-zinc-100 hover:text-white cursor-pointer">
            <SkipForward className="w-7 h-7" />
          </button>
          <button onClick={cycleRepeat} className="p-2 cursor-pointer" style={{ color: repeatMode !== 'off' ? t.primary : '#d4d4d8' }}>
            {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex items-center justify-center gap-4 pt-1 text-xs">
          <button
            onClick={() => setSpeed(speed >= 2 ? 0.5 : Number((speed + 0.25).toFixed(2)))}
            className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-zinc-200 cursor-pointer"
          >
            Speed: {speed}x
          </button>
          <button
            onClick={() => setSleepTimer(sleepMinutesLeft ? null : 30)}
            className="px-3 py-1 rounded-full border flex items-center gap-1.5 cursor-pointer"
            style={sleepMinutesLeft ? { backgroundColor: t.glow, borderColor: t.primary, color: '#fff' } : { borderColor: 'rgba(255,255,255,0.15)', color: '#e4e4e7' }}
          >
            <Moon className="w-3.5 h-3.5" />
            {sleepMinutesLeft ? `Sleep: ${sleepMinutesLeft}m` : 'Sleep 30m'}
          </button>
        </div>
      </div>

      {showEq && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-xl w-full">
            <EqualizerModal onClose={() => setShowEq(false)} />
          </div>
        </div>
      )}
    </div>
  );
}