import type { DiscoverTrack } from '@/types/media';

async function smartFetchJson<T>(url: string): Promise<T | null> {
  try {
    if (window.larkDesktop?.fetchJson) {
      return await window.larkDesktop.fetchJson<T>(url);
    }
    // On the live website, route through our Vercel /api/music-proxy to bypass browser CORS
    if (window.location.protocol.startsWith('http')) {
      const proxyRes = await fetch(`/api/music-proxy?url=${encodeURIComponent(url)}`);
      if (proxyRes.ok) return (await proxyRes.json()) as T;
    }
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function findFullSongId(query: string): Promise<string | null> {
  try {
    if (window.larkDesktop?.findYtId) {
      return await window.larkDesktop.findYtId(query);
    }
    const res = await fetch(`/api/find-yt?q=${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { videoId?: string | null };
    return data.videoId ?? null;
  } catch {
    return null;
  }
}

function fetchDeezerJsonp<T>(url: string): Promise<T | null> {
  return new Promise((resolve) => {
    const cbName = `__dz_cb_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;

    const cleanup = () => {
      delete win[cbName];
      script.remove();
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 6000);

    win[cbName] = (data: T) => {
      window.clearTimeout(timer);
      cleanup();
      resolve(data);
    };

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}output=jsonp&callback=${cbName}`;
    script.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

async function fetchDeezer<T>(url: string): Promise<T | null> {
  if (window.larkDesktop?.fetchJson || window.location.protocol.startsWith('http')) {
    const proxied = await smartFetchJson<T>(url);
    if (proxied) return proxied;
  }
  return await fetchDeezerJsonp<T>(url);
}

interface DeezerTrackRaw {
  id: number;
  title: string;
  duration?: number;
  preview?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_big?: string; cover_medium?: string };
}

interface ITunesResultRaw {
  trackId: number;
  trackName?: string;
  artistName?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
}

function mapDeezer(t: DeezerTrackRaw): DiscoverTrack {
  const artist = t.artist?.name || 'Artist';
  return {
    id: `dz-${t.id}`,
    title: t.title,
    artist,
    genre: t.album?.title || 'Top Chart',
    duration: t.duration || 30,
    artworkUrl: t.album?.cover_big || t.album?.cover_medium || null,
    streamUrl: t.preview || null,
    downloadUrl: null,
    downloadable: false,
    isPreview: true,
    externalUrl: `https://music.youtube.com/search?q=${encodeURIComponent(`${artist} ${t.title}`)}`,
    source: 'charts',
    ext: 'mp3',
  };
}

export async function fetchChartTracks(query = ''): Promise<DiscoverTrack[]> {
  const q = query.trim();

  if (!q) {
    const [globalChart, keSauti, keToxic, keDrake] = await Promise.all([
      fetchDeezer<{ data?: DeezerTrackRaw[] }>('https://api.deezer.com/chart/0/tracks?limit=12'),
      fetchDeezer<{ data?: DeezerTrackRaw[] }>('https://api.deezer.com/search?q=Sauti%20Sol&limit=5'),
      fetchDeezer<{ data?: DeezerTrackRaw[] }>('https://api.deezer.com/search?q=Toxic%20Lyrikali&limit=5'),
      fetchDeezer<{ data?: DeezerTrackRaw[] }>('https://api.deezer.com/search?q=Drake&limit=5'),
    ]);

    const combined = [
      ...(keToxic?.data ?? []),
      ...(keSauti?.data ?? []),
      ...(keDrake?.data ?? []),
      ...(globalChart?.data ?? []),
    ];

    const seen = new Set<string>();
    const out: DiscoverTrack[] = [];
    for (const raw of combined) {
      const key = `${raw.title}-${raw.artist?.name}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(mapDeezer(raw));
    }
    return out;
  }

  const [dzRes, itunesRes] = await Promise.all([
    fetchDeezer<{ data?: DeezerTrackRaw[] }>(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=25`),
    smartFetchJson<{ results?: ITunesResultRaw[] }>(
      `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=KE&media=music&entity=song&limit=15`
    ),
  ]);

  const seen = new Set<string>();
  const results: DiscoverTrack[] = [];

  for (const raw of dzRes?.data ?? []) {
    const mapped = mapDeezer(raw);
    const key = `${mapped.title}-${mapped.artist}`.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      results.push(mapped);
    }
  }

  for (const it of itunesRes?.results ?? []) {
    if (!it.trackName) continue;
    const artist = it.artistName || 'Artist';
    const key = `${it.trackName}-${artist}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      id: `it-${it.trackId}`,
      title: it.trackName,
      artist,
      genre: it.primaryGenreName || 'Kenya Chart',
      duration: it.trackTimeMillis ? Math.round(it.trackTimeMillis / 1000) : 30,
      artworkUrl: it.artworkUrl100 ? it.artworkUrl100.replace('100x100bb', '600x600bb') : null,
      streamUrl: null,
      downloadUrl: null,
      downloadable: false,
      isPreview: true,
      externalUrl: `https://music.youtube.com/search?q=${encodeURIComponent(`${artist} ${it.trackName}`)}`,
      source: 'charts',
      ext: 'm4a',
    });
  }

  return results;
}

const AUDIUS_BASE = 'https://api.audius.co/v1';

export async function fetchAudiusTracks(query = ''): Promise<DiscoverTrack[]> {
  try {
    const endpoint = query.trim()
      ? `${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(query.trim())}&limit=50&app_name=PulsePlayer`
      : `${AUDIUS_BASE}/tracks/trending?limit=50&app_name=PulsePlayer`;

    const json = await smartFetchJson<{
      data?: Array<{
        id: string;
        title: string;
        genre?: string;
        duration?: number;
        is_downloadable?: boolean;
        artwork?: { '480x480'?: string; '150x150'?: string };
        user?: { name?: string };
      }>;
    }>(endpoint);

    const all = json?.data ?? [];
    const downloadableFirst = [
      ...all.filter((t) => t.is_downloadable),
      ...all.filter((t) => !t.is_downloadable),
    ];

    return downloadableFirst.slice(0, 20).map((t) => {
      const streamUrl = `${AUDIUS_BASE}/tracks/${encodeURIComponent(t.id)}/stream?app_name=PulsePlayer`;
      return {
        id: `audius-${t.id}`,
        title: t.title,
        artist: t.user?.name || 'Artist',
        genre: t.genre || 'Music',
        duration: t.duration || 0,
        artworkUrl: t.artwork?.['480x480'] || t.artwork?.['150x150'] || null,
        streamUrl,
        downloadUrl: t.is_downloadable ? streamUrl : null,
        downloadable: Boolean(t.is_downloadable),
        source: 'audius',
        ext: 'mp3',
      };
    });
  } catch {
    return [];
  }
}

export async function fetchArchiveTracks(query = ''): Promise<DiscoverTrack[]> {
  try {
    const qBase =
      'mediatype:audio AND (collection:netlabels OR collection:audio_music) ' +
      'AND -collection:librivoxaudio AND -collection:audio_bookspoetry ' +
      'AND format:(MP3) AND -access-restricted-item:(true)';

    const fullQ = query.trim() ? `(${query.trim()}) AND ${qBase}` : qBase;
    const url =
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(fullQ)}` +
      `&fl[]=identifier&fl[]=title&fl[]=creator&sort[]=downloads+desc&rows=16&output=json`;

    const json = await smartFetchJson<{
      response?: { docs?: Array<{ identifier: string; title?: string; creator?: string | string[] }> };
    }>(url);

    return (json?.response?.docs ?? []).map((doc) => {
      const creator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
      return {
        id: `archive-${doc.identifier}`,
        title: doc.title || doc.identifier,
        artist: creator || 'Netlabel Artist',
        genre: 'Free Music MP3',
        duration: 0,
        artworkUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
        streamUrl: null,
        downloadUrl: null,
        downloadable: true,
        source: 'archive',
        ext: 'mp3',
      };
    });
  } catch {
    return [];
  }
}

export async function resolveArchiveAudioUrl(identifier: string): Promise<{ url: string; ext: string } | null> {
  try {
    const cleanId = identifier.replace(/^archive-/, '');
    const data = await smartFetchJson<{ result?: Array<{ name: string }> }>(
      `https://archive.org/metadata/${encodeURIComponent(cleanId)}/files`
    );
    const files = data?.result ?? [];
    const mp3 = files.find((f) => /\.mp3$/i.test(f.name) && !f.name.startsWith('__'));
    const flac = files.find((f) => /\.flac$/i.test(f.name) && !f.name.startsWith('__'));
    const pick = mp3 ?? flac;
    if (!pick) return null;

    return {
      url: `https://archive.org/download/${encodeURIComponent(cleanId)}/${encodeURIComponent(pick.name)}`,
      ext: /\.flac$/i.test(pick.name) ? 'flac' : 'mp3',
    };
  } catch {
    return null;
  }
}