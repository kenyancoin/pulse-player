import { Sliders, Volume2, Sparkles, X } from 'lucide-react';
import { LARK_EQ_BANDS, LARK_PRESETS } from '@/audio/LarkEngine';
import { useLarkStore } from '@/store/useLarkStore';
import { PULSE_THEMES, type LarkPresetName, type ReverbPreset } from '@/types/media';

const PRESET_KEYS = Object.keys(LARK_PRESETS) as LarkPresetName[];
const REVERB_MODES: { id: ReverbPreset; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'smallRoom', label: 'Small Room' },
  { id: 'mediumHall', label: 'Medium Hall' },
  { id: 'largeArena', label: 'Large Arena' },
];

export function EqualizerModal({ onClose }: { onClose?: () => void }) {
  const {
    theme, borderStyle, eqPreset, eqGains, bassBoost, volumeBoost, reverb,
    applyEqPreset, setEqBand, setBassBoost, setVolumeBoost, setReverb,
  } = useLarkStore();

  const t = PULSE_THEMES[theme] ?? PULSE_THEMES.cars;
  const borderClass = `pulse-border-${borderStyle}`;

  return (
    <div
      className={`relative rounded-3xl backdrop-blur-2xl p-6 flex flex-col gap-6 ${borderClass}`}
      style={{ backgroundColor: t.surface }}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <Sliders className="w-5 h-5" style={{ color: t.primary }} />
          <h2 className="font-bold text-base tracking-wide">Pulse Equalizer &amp; Sound Field</h2>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2.5">
          Genre Presets ({eqPreset === 'custom' ? 'Custom' : LARK_PRESETS[eqPreset].label})
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_KEYS.map((key) => {
            const active = eqPreset === key;
            return (
              <button
                key={key}
                onClick={() => applyEqPreset(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  active ? 'text-zinc-950 shadow-lg' : 'bg-white/5 border border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
                style={active ? { background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 16px ${t.glow}` } : undefined}
              >
                {LARK_PRESETS[key].label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-3 py-3 bg-black/40 rounded-2xl border border-white/5 px-3">
        {LARK_EQ_BANDS.map((band) => {
          const val = eqGains[band.index] ?? 0;
          return (
            <div key={band.index} className="flex flex-col items-center gap-2">
              <span className="text-xs font-mono" style={{ color: t.primary }}>
                {val > 0 ? `+${val}` : val}dB
              </span>
              <div className="h-32 flex items-center justify-center">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={val}
                  onChange={(e) => setEqBand(band.index, parseFloat(e.target.value))}
                  style={{ accentColor: t.primary }}
                  className="w-28 -rotate-90 cursor-pointer"
                />
              </div>
              <span className="text-[11px] font-medium text-zinc-400">{band.label}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-black/40 border border-white/5 p-4 flex flex-col gap-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Sparkles className="w-3.5 h-3.5" style={{ color: t.primary }} /> Bass Boost
            </span>
            <span className="font-mono" style={{ color: t.primary }}>{bassBoost}%</span>
          </div>
          <input
            type="range" min={0} max={100} value={bassBoost}
            onChange={(e) => setBassBoost(parseInt(e.target.value, 10))}
            style={{ accentColor: t.primary }}
            className="w-full cursor-pointer"
          />
        </div>

        <div className="rounded-2xl bg-black/40 border border-white/5 p-4 flex flex-col gap-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Volume2 className="w-3.5 h-3.5" style={{ color: t.secondary }} /> Volume Booster
            </span>
            <span className="font-mono" style={{ color: t.secondary }}>+{volumeBoost}%</span>
          </div>
          <input
            type="range" min={0} max={100} value={volumeBoost}
            onChange={(e) => setVolumeBoost(parseInt(e.target.value, 10))}
            style={{ accentColor: t.secondary }}
            className="w-full cursor-pointer"
          />
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
          Reverb &amp; Sound Field
        </div>
        <div className="grid grid-cols-4 gap-2">
          {REVERB_MODES.map((m) => {
            const active = reverb === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setReverb(m.id)}
                className="py-2 rounded-xl text-xs font-semibold border transition cursor-pointer"
                style={
                  active
                    ? { backgroundColor: t.glow, borderColor: t.primary, color: '#fff' }
                    : { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)', color: '#a1a1aa' }
                }
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}