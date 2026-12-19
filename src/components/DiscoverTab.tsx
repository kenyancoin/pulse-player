import { useEffect, useState } from 'react';
import { Search, Play, Download, Check, Loader2, Globe, Flame, Video } from 'lucide-react';
import {
  fetchArchiveTracks,
  fetchAudiusTracks,
  fetchChartTracks,
  findFullSongId,
  resolveArchiveAudioUrl,
} from '@/lib/discoverApi';
import { useLarkStore } from '@/store/useLarkStore';
import { PULSE_THEMES, type DiscoverTrack } from '@/types/media';

const HIT_CHIPS = ['Sauti Sol', 'Toxic Lyrikali', 'Kapitani', 'Drake', 'Wakadinali', 'Bien', 'Burna Boy', 'Nyashinski'];
const FREE_CHIPS = ['Afrobeats', 'Hip-Hop', 'Amapiano', 'Lo-Fi', 'Jazz', 'Electronic'];

export function DiscoverTab({ accentHex }: { accentHex: string }) {
  const { theme, borderStyle, currentId, activeEmbed, setActiveEmbed, playExternalTrack, addDownloadedTrack } = useLarkStore();

  const t = PULSE_THEMES[theme] ?? PULSE_THEMES.cars;
  const borderClass = `pulse-border-${borderStyle}`;

  const [mode, setMode] = useState<'charts' | 'free'>('charts');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DiscoverTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyPlayId, setBusyPlayId] = useState<string | null>(null);
  const [busyDlId, setBusyDlId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSearch = async (q: string, activeMode: 'charts' | 'free') => {
    setLoading(true);
    setErrorMsg(null);
    if (activeMode === 'charts') {
      setResults(await fetchChartTracks(q));
    } else {
      const [aud, arch] = await Promise.all([fetchAudiusTracks(q), fetchArchiveTracks(q)]);
      setResults([...aud, ...arch]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void runSearch('', mode);
  }, [mode]);

  const handlePlayFullAudio = async (track: DiscoverTrack, openVideo = false) => {
    setBusyPlayId(track.id);
    setErrorMsg(null);

    if (mode === 'free') {
      let playUrl = track.streamUrl;
      let ext = track.ext;
      if (!playUrl && track.source === 'archive') {
        const resolved = await resolveArchiveAudioUrl(track.id);
        if (resolved) {
          playUrl = resolved.url;
          ext = resolved.ext;
        }
      }
      setBusyPlayId(null);
      if (playUrl) {
        await playExternalTrack({
          id: track.id,
          title: track.title,
          artist: track.artist,
          url: playUrl,
          artworkUrl: track.artworkUrl,
          duration: track.duration,
          ext: ext.toUpperCase(),
        });
        return;
      }
    }

    // Play the FULL song online (audio-only minimized bar by default!)
    const videoId = await findFullSongId(`${track.artist} ${track.title} official audio`);
    setBusyPlayId(null);
    if (videoId) {
      setActiveEmbed({ videoId, title: track.title, artist: track.artist }, !openVideo);
    } else {
      setErrorMsg(`Could not load full stream for "${track.title}".`);
    }
  };

  const handleDownload = async (track: DiscoverTrack) => {
    setBusyDlId(track.id);
    setErrorMsg(null);
    try {
      const resolved = track.downloadUrl
        ? { url: track.downloadUrl, ext: track.ext }
        : track.source === 'archive'
          ? await resolveArchiveAudioUrl(track.id)
          : null;

      if (!resolved) {
        setErrorMsg('Direct download is disabled by the artist for this track.');
        setBusyDlId(null);
        return;
      }

      const safeFilename = `${track.artist} - ${track.title}.${resolved.ext}`;

      if (window.larkDesktop?.downloadTrack) {
        const savedRaw = await window.larkDesktop.downloadTrack({
          url: resolved.url,
          filename: safeFilename,
        });
        addDownloadedTrack(savedRaw);
      } else {
        const a = document.createElement('a');
        a.href = resolved.url;
        a.download = safeFilename;
        a.target = '_blank';
        a.click();
      }
      setSavedIds((s) => ({ ...s, [track.id]: true }));
    } catch {
      setErrorMsg(`Download failed for "${track.title}".`);
    } finally {
      setBusyDlId(null);
    }
  };

  const chips = mode === 'charts' ? HIT_CHIPS : FREE_CHIPS;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex bg-black/40 border border-white/15 rounded-full p-1 text-xs font-semibold backdrop-blur-md">
          <button
            onClick={() => setMode('charts')}
            className={`px-3.5 py-1.5 rounded-full cursor-pointer transition flex items-center gap-1.5 ${
              mode === 'charts' ? 'text-zinc-950 font-bold' : 'text-zinc-300 hover:text-white'
            }`}
            style={mode === 'charts' ? { backgroundColor: accentHex } : undefined}
          >
            <Flame className="w-3.5 h-3.5" /> Kenya &amp; Global Hits
          </button>
          <button
            onClick={() => setMode('free')}
            className={`px-3.5 py-1.5 rounded-full cursor-pointer transition flex items-center gap-1.5 ${
              mode === 'free' ? 'text-zinc-950 font-bold' : 'text-zinc-300 hover:text-white'
            }`}
            style={mode === 'free' ? { backgroundColor: accentHex } : undefined}
          >
            <Globe className="w-3.5 h-3.5" /> Free MP3 Downloads
          </button>
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); void runSearch(query, mode); }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'charts' ? 'Search Sauti Sol, Drake, Toxic Lyrikali...' : 'Search free music MP3s...'}
              className="w-full bg-black/40 border border-white/15 rounded-full pl-9 pr-4 py-1.5 text-xs outline-none focus:border-white/30 backdrop-blur-md"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-zinc-950 cursor-pointer"
            style={{ backgroundColor: accentHex }}
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {chips.map((chip) => (
          <button
            key={chip}
            onClick={() => { setQuery(chip); void runSearch(chip, mode); }}
            className="px-3 py-1 rounded-full text-xs bg-black/35 hover:bg-white/15 border border-white/15 text-zinc-200 whitespace-nowrap cursor-pointer backdrop-blur-md"
          >
            {chip}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/35 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-zinc-300">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: accentHex }} />
          Searching music catalog...
        </div>
      ) : results.length === 0 ? (
        <div className={`rounded-3xl p-10 text-center text-xs text-zinc-300 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
          No matches found for &quot;{query}&quot;. Try another artist name or genre.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {results.map((track) => {
            const active = currentId === track.id || activeEmbed?.title === track.title;
            const isSaved = savedIds[track.id];

            return (
              <div
                key={track.id}
                onClick={() => void handlePlayFullAudio(track, false)}
                className={`relative flex items-center gap-3 p-3 rounded-2xl backdrop-blur-xl cursor-pointer transition ${
                  active ? borderClass : borderStyle === 'none' ? 'pulse-border-none' : 'border border-white/12 hover:bg-white/5'
                }`}
                style={{ backgroundColor: t.surface }}
              >
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/50 shrink-0 flex items-center justify-center">
                  {track.artworkUrl ? (
                    <img src={track.artworkUrl} alt={track.title} className="w-full h-full object-cover" />
                  ) : (
                    <Globe className="w-5 h-5 text-zinc-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate" style={active ? { color: accentHex } : undefined}>
                    {track.title}
                  </div>
                  <div className="text-xs text-zinc-300 truncate">
                    {track.artist} • {track.genre}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => void handlePlayFullAudio(track, false)}
                    disabled={busyPlayId === track.id}
                    title="Play Full Song (Audio Mode)"
                    className="px-3 py-1.5 rounded-full text-xs font-bold text-zinc-950 flex items-center gap-1 cursor-pointer shadow"
                    style={{ backgroundColor: accentHex }}
                  >
                    {busyPlayId === track.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    <span>Play</span>
                  </button>

                  {mode === 'charts' && (
                    <button
                      onClick={() => void handlePlayFullAudio(track, true)}
                      disabled={busyPlayId === track.id}
                      title="Watch Music Video"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {track.downloadable && (
                    <button
                      onClick={() => void handleDownload(track)}
                      disabled={busyDlId === track.id || isSaved}
                      title="Download MP3"
                      className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer text-white"
                    >
                      {busyDlId === track.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Saved
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" /> Save
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}