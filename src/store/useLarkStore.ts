import { create } from 'zustand';
import {
  PULSE_THEMES,
  type ActiveEmbed,
  type BorderStyle,
  type FolderSortMode,
  type LarkPresetName,
  type LarkThemeName,
  type LayoutMode,
  type LyricLine,
  type MainTab,
  type MediaItem,
  type MusicSubTab,
  type Playlist,
  type RawScannedFile,
  type RepeatMode,
  type ReverbPreset,
  type UserProfile,
} from '@/types/media';
import { LARK_PRESETS, larkEngine } from '@/audio/LarkEngine';
import { getSavedSessionUser, signInUser, signOutUser, signUpUser } from '@/lib/authService';

function getStorageKey(userId?: string | null) {
  return `pulse-player-prefs-v3-${userId || 'guest'}`;
}

interface PersistedPrefs {
  favoriteIds: string[];
  playlists: Playlist[];
  pinnedFolders: string[];
  folderSort: FolderSortMode;
  theme: LarkThemeName;
  customBgUrl: string | null;
  bgDim: number;
  borderStyle: BorderStyle;
  layoutMode: LayoutMode;
  eqPreset: LarkPresetName | 'custom';
  eqGains: number[];
  bassBoost: number;
  volumeBoost: number;
  reverb: ReverbPreset;
}

function loadPrefs(userId?: string | null): PersistedPrefs {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
      return {
        favoriteIds: parsed.favoriteIds ?? [],
        playlists: parsed.playlists ?? [],
        pinnedFolders: parsed.pinnedFolders ?? [],
        folderSort: parsed.folderSort ?? 'az',
        theme: parsed.theme && PULSE_THEMES[parsed.theme] ? parsed.theme : 'cars',
        customBgUrl: parsed.customBgUrl ?? null,
        bgDim: typeof parsed.bgDim === 'number' ? parsed.bgDim : 55,
        borderStyle: parsed.borderStyle ?? 'strolling',
        layoutMode: parsed.layoutMode ?? 'list',
        eqPreset: parsed.eqPreset ?? 'normal',
        eqGains: parsed.eqGains ?? [...LARK_PRESETS.normal.gains],
        bassBoost: parsed.bassBoost ?? 15,
        volumeBoost: parsed.volumeBoost ?? 0,
        reverb: parsed.reverb ?? 'none',
      };
    }
  } catch {}
  return {
    favoriteIds: [],
    playlists: [],
    pinnedFolders: [],
    folderSort: 'az',
    theme: 'cars',
    customBgUrl: null,
    bgDim: 55,
    borderStyle: 'strolling',
    layoutMode: 'list',
    eqPreset: 'normal',
    eqGains: [...LARK_PRESETS.normal.gains],
    bassBoost: 15,
    volumeBoost: 0,
    reverb: 'none',
  };
}

function savePrefs(p: Partial<PersistedPrefs>, userId?: string | null) {
  try {
    const cur = loadPrefs(userId);
    localStorage.setItem(getStorageKey(userId), JSON.stringify({ ...cur, ...p }));
  } catch {}
}

function parseLrc(lrc: string): LyricLine[] {
  const out: LyricLine[] = [];
  const rx = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  for (const line of lrc.split('\n')) {
    const matches = Array.from(line.matchAll(rx));
    if (!matches.length) continue;
    const text = line.replace(rx, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const ms = parseInt((m[3] || '0').padEnd(3, '0').slice(0, 3), 10);
      out.push({ time: min * 60 + sec + ms / 1000, text });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

let sleepInterval: number | null = null;

interface LarkState {
  currentUser: UserProfile | null;
  authModalOpen: boolean;
  activeEmbed: ActiveEmbed | null;
  embedAudioOnly: boolean;

  items: MediaItem[];
  playlists: Playlist[];
  pinnedFolders: string[];
  folderSort: FolderSortMode;

  currentId: string | null;
  isPlaying: boolean;
  isScanning: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  speed: number;
  repeatMode: RepeatMode;
  isShuffle: boolean;

  mainTab: MainTab;
  musicSubTab: MusicSubTab;
  searchQuery: string;
  nowPlayingOpen: boolean;
  theme: LarkThemeName;
  customBgUrl: string | null;
  bgDim: number;
  borderStyle: BorderStyle;
  layoutMode: LayoutMode;

  eqPreset: LarkPresetName | 'custom';
  eqGains: number[];
  bassBoost: number;
  volumeBoost: number;
  reverb: ReverbPreset;
  sleepMinutesLeft: number | null;

  lyricsLoading: boolean;
  lyricsSynced: LyricLine[];
  lyricsPlain: string | null;

  setAuthModalOpen: (open: boolean) => void;
  setActiveEmbed: (embed: ActiveEmbed | null, audioOnly?: boolean) => void;
  setEmbedAudioOnly: (audioOnly: boolean) => void;
  signUp: (name: string, email: string, password: string) => Promise<{ error?: string }>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => void;

  initApp: () => Promise<void>;
  scanDefaultFolders: () => Promise<void>;
  pickFolder: () => Promise<void>;
  importWebFiles: (files: FileList | File[]) => Promise<void>;
  addDownloadedTrack: (raw: RawScannedFile) => void;
  playExternalTrack: (track: {
    id: string;
    title: string;
    artist: string;
    url: string;
    artworkUrl: string | null;
    duration: number;
    ext: string;
  }) => Promise<void>;

  playItem: (id: string) => Promise<void>;
  playFolder: (folderName: string, shuffle?: boolean) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (sec: number) => void;
  setVolume: (v: number) => void;
  setSpeed: (rate: number) => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  toggleFavorite: (id: string) => void;

  createPlaylist: (name: string) => void;
  addToPlaylist: (playlistId: string, trackId: string) => void;
  removePlaylist: (playlistId: string) => void;
  setFolderSort: (sort: FolderSortMode) => void;
  togglePinFolder: (folder: string) => void;

  setMainTab: (t: MainTab) => void;
  setMusicSubTab: (t: MusicSubTab) => void;
  setSearchQuery: (q: string) => void;
  setNowPlayingOpen: (open: boolean) => void;
  setTheme: (t: LarkThemeName) => void;
  uploadCustomBg: (file: File) => Promise<void>;
  setBgDim: (dim: number) => void;
  setBorderStyle: (b: BorderStyle) => void;
  setLayoutMode: (m: LayoutMode) => void;

  applyEqPreset: (preset: LarkPresetName) => void;
  setEqBand: (index: number, db: number) => void;
  setBassBoost: (pct: number) => void;
  setVolumeBoost: (pct: number) => void;
  setReverb: (r: ReverbPreset) => void;
  setSleepTimer: (minutes: number | null) => void;
  loadLyrics: (item: MediaItem) => Promise<void>;
}

export const useLarkStore = create<LarkState>((set, get) => {
  const initialUser = typeof window !== 'undefined' ? getSavedSessionUser() : null;
  const prefs = loadPrefs(initialUser?.id);

  const syncLockScreen = (item: MediaItem, playing: boolean) => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.title,
      artist: item.artist,
      album: item.album,
      artwork: item.artworkUrl ? [{ src: item.artworkUrl, sizes: '512x512', type: 'image/png' }] : [],
    });
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('play', () => void get().togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => void get().togglePlay());
    navigator.mediaSession.setActionHandler('nexttrack', () => void get().nextTrack());
    navigator.mediaSession.setActionHandler('previoustrack', () => void get().prevTrack());
    navigator.mediaSession.setActionHandler('seekto', (d) => {
      if (typeof d.seekTime === 'number') get().seek(d.seekTime);
    });
  };

  const applyProfileState = (user: UserProfile | null) => {
    const p = loadPrefs(user?.id);
    const favSet = new Set(p.favoriteIds);
    p.eqGains.forEach((g, i) => larkEngine.setEqBand(i, g));
    larkEngine.setBassBoost(p.bassBoost);
    larkEngine.setVolume(get().volume, p.volumeBoost);
    larkEngine.setReverb(p.reverb);

    set((s) => ({
      currentUser: user,
      authModalOpen: false,
      playlists: p.playlists,
      pinnedFolders: p.pinnedFolders,
      folderSort: p.folderSort,
      theme: p.theme,
      customBgUrl: p.customBgUrl,
      bgDim: p.bgDim,
      borderStyle: p.borderStyle,
      layoutMode: p.layoutMode,
      eqPreset: p.eqPreset,
      eqGains: p.eqGains,
      bassBoost: p.bassBoost,
      volumeBoost: p.volumeBoost,
      reverb: p.reverb,
      items: s.items.map((x) => ({ ...x, isFavorite: favSet.has(x.id) })),
    }));
  };

  const ingestRawFiles = async (rawList: RawScannedFile[]) => {
    const favSet = new Set(loadPrefs(get().currentUser?.id).favoriteIds);
    const existingMap = new Map(get().items.map((x) => [x.id, x]));

    const mapped: MediaItem[] = rawList.map((f) => {
      const old = existingMap.get(f.id);
      return old ?? {
        id: f.id,
        name: f.name,
        title: f.name,
        artist: 'Unknown Artist',
        album: f.folder || 'Local Folder',
        folder: f.folder || 'Root',
        ext: f.ext,
        kind: f.kind,
        duration: 0,
        size: f.size,
        url: f.url,
        artworkUrl: null,
        isFavorite: favSet.has(f.id),
        playCount: 0,
        lastPlayedAt: 0,
      };
    });

    const mergedMap = new Map<string, MediaItem>();
    for (const item of get().items) mergedMap.set(item.id, item);
    for (const item of mapped) mergedMap.set(item.id, item);
    set({ items: Array.from(mergedMap.values()), isScanning: false });

    const toEnrich = mapped.filter((x) => x.kind === 'audio' && x.artist === 'Unknown Artist').slice(0, 120);
    if (!toEnrich.length) return;

    const { parseBlob, selectCover } = await import('music-metadata');
    for (const item of toEnrich) {
      try {
        const res = await fetch(item.url);
        const blob = await res.blob();
        const meta = await parseBlob(blob, { duration: true });
        const cover = selectCover(meta.common.picture);
        const artworkUrl = cover
          ? URL.createObjectURL(new Blob([new Uint8Array(cover.data)], { type: cover.format }))
          : null;

        set((s) => ({
          items: s.items.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  title: meta.common.title || x.title,
                  artist: meta.common.artist || 'Unknown Artist',
                  album: meta.common.album || x.folder,
                  duration: meta.format.duration || x.duration,
                  artworkUrl: artworkUrl ?? x.artworkUrl,
                }
              : x
          ),
        }));
      } catch {}
    }
  };

  return {
    currentUser: initialUser,
    authModalOpen: false,
    activeEmbed: null,
    embedAudioOnly: true,

    items: [],
    playlists: prefs.playlists,
    pinnedFolders: prefs.pinnedFolders,
    folderSort: prefs.folderSort,
    currentId: null,
    isPlaying: false,
    isScanning: false,
    currentTime: 0,
    duration: 0,
    volume: 0.9,
    speed: 1,
    repeatMode: 'all',
    isShuffle: false,
    mainTab: 'music',
    musicSubTab: 'songs',
    searchQuery: '',
    nowPlayingOpen: false,
    theme: prefs.theme,
    customBgUrl: prefs.customBgUrl,
    bgDim: prefs.bgDim,
    borderStyle: prefs.borderStyle,
    layoutMode: prefs.layoutMode,
    eqPreset: prefs.eqPreset,
    eqGains: prefs.eqGains,
    bassBoost: prefs.bassBoost,
    volumeBoost: prefs.volumeBoost,
    reverb: prefs.reverb,
    sleepMinutesLeft: null,
    lyricsLoading: false,
    lyricsSynced: [],
    lyricsPlain: null,

    setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),

    setActiveEmbed: (activeEmbed, audioOnly = true) => {
      if (activeEmbed) {
        larkEngine.pause();
        set({ activeEmbed, embedAudioOnly: audioOnly, isPlaying: false });
      } else {
        set({ activeEmbed: null });
      }
    },

    setEmbedAudioOnly: (embedAudioOnly) => set({ embedAudioOnly }),

    signUp: async (name, email, password) => {
      const res = await signUpUser(name, email, password);
      if (res.user) applyProfileState(res.user);
      return { error: res.error };
    },

    signIn: async (email, password) => {
      const res = await signInUser(email, password);
      if (res.user) applyProfileState(res.user);
      return { error: res.error };
    },

    signOut: () => {
      signOutUser();
      applyProfileState(null);
    },

    initApp: async () => {
      larkEngine.subscribe({
        onTime: (currentTime, duration) => set({ currentTime, duration }),
        onEnded: () => {
          if (get().repeatMode === 'one' && get().currentId) void get().playItem(get().currentId!);
          else void get().nextTrack();
        },
      });
      await get().scanDefaultFolders();
    },

    scanDefaultFolders: async () => {
      if (!window.larkDesktop) return;
      set({ isScanning: true });
      const raw = await window.larkDesktop.scanDefaults();
      await ingestRawFiles(raw);
    },

    pickFolder: async () => {
      if (!window.larkDesktop) return;
      set({ isScanning: true });
      const raw = await window.larkDesktop.pickFolder();
      await ingestRawFiles(raw);
    },

    importWebFiles: async (fileList) => {
      const files = Array.from(fileList);
      if (!files.length) return;
      set({ isScanning: true });
      const raw: RawScannedFile[] = [];
      for (const f of files) {
        const isVid = f.type.startsWith('video/') || /\.(mp4|webm|mkv|mov)$/i.test(f.name);
        const isAud = f.type.startsWith('audio/') || /\.(mp3|flac|wav|ogg|m4a|aac|opus)$/i.test(f.name);
        if (!isVid && !isAud) continue;
        const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        const folder = rel.includes('/') ? rel.split('/')[0] : 'Local Files';
        raw.push({
          id: `${f.name}-${f.size}`,
          name: f.name.replace(/\.[^/.]+$/, ''),
          filePath: f.name,
          folder,
          ext: f.name.split('.').pop()?.toUpperCase() || 'MEDIA',
          kind: isVid ? 'video' : 'audio',
          size: f.size,
          url: URL.createObjectURL(f),
        });
      }
      await ingestRawFiles(raw);
    },

    addDownloadedTrack: (raw) => {
      void ingestRawFiles([raw]);
    },

    playExternalTrack: async (track) => {
      const existing = get().items.find((x) => x.id === track.id);
      if (!existing) {
        const newItem: MediaItem = {
          id: track.id,
          name: track.title,
          title: track.title,
          artist: track.artist,
          album: 'Online Stream',
          folder: 'Online Stream',
          ext: track.ext,
          kind: 'audio',
          duration: track.duration,
          size: 0,
          url: track.url,
          artworkUrl: track.artworkUrl,
          isFavorite: false,
          playCount: 0,
          lastPlayedAt: 0,
        };
        set((s) => ({ items: [newItem, ...s.items] }));
      }
      await get().playItem(track.id);
    },

    playItem: async (id) => {
      const item = get().items.find((x) => x.id === id);
      if (!item) return;

      set((s) => ({
        activeEmbed: null,
        currentId: id,
        isPlaying: true,
        currentTime: 0,
        duration: item.duration,
        items: s.items.map((x) =>
          x.id === id ? { ...x, playCount: x.playCount + 1, lastPlayedAt: Date.now() } : x
        ),
        nowPlayingOpen: item.kind === 'video' ? true : s.nowPlayingOpen,
      }));

      await larkEngine.loadAndPlay(item.url, item.kind, get().speed);
      const { eqGains, bassBoost, volumeBoost, volume, reverb } = get();
      eqGains.forEach((g, i) => larkEngine.setEqBand(i, g));
      larkEngine.setBassBoost(bassBoost);
      larkEngine.setVolume(volume, volumeBoost);
      larkEngine.setReverb(reverb);

      syncLockScreen(item, true);
      if (item.kind === 'audio') void get().loadLyrics(item);
    },

    playFolder: async (folderName, shuffle = false) => {
      const list = get().items.filter((x) => x.kind === 'audio' && x.folder === folderName);
      if (!list.length) return;
      set({ isShuffle: shuffle });
      const pick = shuffle ? list[Math.floor(Math.random() * list.length)] : list[0];
      await get().playItem(pick.id);
    },

    togglePlay: async () => {
      const { isPlaying, currentId, items } = get();
      if (!currentId && items[0]) {
        await get().playItem(items[0].id);
        return;
      }
      const cur = items.find((x) => x.id === currentId);
      if (isPlaying) {
        larkEngine.pause();
        set({ isPlaying: false });
        if (cur) syncLockScreen(cur, false);
      } else {
        set({ activeEmbed: null });
        await larkEngine.play();
        set({ isPlaying: true });
        if (cur) syncLockScreen(cur, true);
      }
    },

    nextTrack: async () => {
      const { items, currentId, isShuffle, repeatMode } = get();
      const current = items.find((x) => x.id === currentId);
      const pool = current ? items.filter((x) => x.kind === current.kind) : items;
      if (!pool.length) return;

      if (isShuffle && pool.length > 1) {
        const others = pool.filter((x) => x.id !== currentId);
        await get().playItem(others[Math.floor(Math.random() * others.length)].id);
        return;
      }
      const idx = pool.findIndex((x) => x.id === currentId) + 1;
      if (idx >= pool.length) {
        if (repeatMode === 'all') await get().playItem(pool[0].id);
        else { larkEngine.pause(); set({ isPlaying: false }); }
        return;
      }
      await get().playItem(pool[idx].id);
    },

    prevTrack: async () => {
      const { items, currentId, currentTime } = get();
      if (currentTime > 3) { larkEngine.seek(0); set({ currentTime: 0 }); return; }
      const current = items.find((x) => x.id === currentId);
      const pool = current ? items.filter((x) => x.kind === current.kind) : items;
      if (!pool.length) return;
      const idx = pool.findIndex((x) => x.id === currentId);
      await get().playItem(pool[idx <= 0 ? pool.length - 1 : idx - 1].id);
    },

    seek: (sec) => { larkEngine.seek(sec); set({ currentTime: sec }); },
    setVolume: (v) => { larkEngine.setVolume(v, get().volumeBoost); set({ volume: v }); },
    setSpeed: (rate) => { larkEngine.setSpeed(rate); set({ speed: rate }); },
    cycleRepeat: () => {
      const order: RepeatMode[] = ['all', 'one', 'off'];
      set({ repeatMode: order[(order.indexOf(get().repeatMode) + 1) % order.length] });
    },
    toggleShuffle: () => set((s) => ({ isShuffle: !s.isShuffle })),

    toggleFavorite: (id) => {
      const uid = get().currentUser?.id;
      set((s) => {
        const nextItems = s.items.map((x) => (x.id === id ? { ...x, isFavorite: !x.isFavorite } : x));
        savePrefs({ favoriteIds: nextItems.filter((x) => x.isFavorite).map((x) => x.id) }, uid);
        return { items: nextItems };
      });
    },

    createPlaylist: (name) => {
      const uid = get().currentUser?.id;
      const pl: Playlist = { id: crypto.randomUUID(), name: name.trim() || 'New Playlist', trackIds: [], createdAt: Date.now() };
      set((s) => {
        const playlists = [...s.playlists, pl];
        savePrefs({ playlists }, uid);
        return { playlists };
      });
    },

    addToPlaylist: (playlistId, trackId) => {
      const uid = get().currentUser?.id;
      set((s) => {
        const playlists = s.playlists.map((p) =>
          p.id === playlistId && !p.trackIds.includes(trackId)
            ? { ...p, trackIds: [...p.trackIds, trackId] }
            : p
        );
        savePrefs({ playlists }, uid);
        return { playlists };
      });
    },

    removePlaylist: (playlistId) => {
      const uid = get().currentUser?.id;
      set((s) => {
        const playlists = s.playlists.filter((p) => p.id !== playlistId);
        savePrefs({ playlists }, uid);
        return { playlists };
      });
    },

    setFolderSort: (folderSort) => {
      savePrefs({ folderSort }, get().currentUser?.id);
      set({ folderSort });
    },

    togglePinFolder: (folder) => {
      const uid = get().currentUser?.id;
      set((s) => {
        const exists = s.pinnedFolders.includes(folder);
        const pinnedFolders = exists
          ? s.pinnedFolders.filter((f) => f !== folder)
          : [folder, ...s.pinnedFolders];
        savePrefs({ pinnedFolders }, uid);
        return { pinnedFolders };
      });
    },

    setMainTab: (mainTab) => set({ mainTab }),
    setMusicSubTab: (musicSubTab) => set({ musicSubTab }),
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setNowPlayingOpen: (nowPlayingOpen) => set({ nowPlayingOpen }),
    setTheme: (theme) => { savePrefs({ theme }, get().currentUser?.id); set({ theme }); },

    uploadCustomBg: async (file) => {
      const dataUrl = await new Promise<string>((resolve) => {
        const img = new Image();
        const rawUrl = URL.createObjectURL(file);
        img.onload = () => {
          const maxW = 1920;
          const maxH = 1080;
          const ratio = Math.min(1, maxW / img.width, maxH / img.height);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(rawUrl);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        };
        img.src = rawUrl;
      });
      savePrefs({ theme: 'custom', customBgUrl: dataUrl }, get().currentUser?.id);
      set({ theme: 'custom', customBgUrl: dataUrl });
    },

    setBgDim: (bgDim) => { savePrefs({ bgDim }, get().currentUser?.id); set({ bgDim }); },
    setBorderStyle: (borderStyle) => { savePrefs({ borderStyle }, get().currentUser?.id); set({ borderStyle }); },
    setLayoutMode: (layoutMode) => { savePrefs({ layoutMode }, get().currentUser?.id); set({ layoutMode }); },

    applyEqPreset: (preset) => {
      const gains = [...LARK_PRESETS[preset].gains];
      gains.forEach((g, i) => larkEngine.setEqBand(i, g));
      savePrefs({ eqPreset: preset, eqGains: gains }, get().currentUser?.id);
      set({ eqPreset: preset, eqGains: gains });
    },

    setEqBand: (index, db) => {
      larkEngine.setEqBand(index, db);
      const uid = get().currentUser?.id;
      set((s) => {
        const eqGains = s.eqGains.map((g, i) => (i === index ? db : g));
        savePrefs({ eqPreset: 'custom', eqGains }, uid);
        return { eqPreset: 'custom', eqGains };
      });
    },

    setBassBoost: (pct) => {
      larkEngine.setBassBoost(pct);
      savePrefs({ bassBoost: pct }, get().currentUser?.id);
      set({ bassBoost: pct });
    },

    setVolumeBoost: (pct) => {
      larkEngine.setVolume(get().volume, pct);
      savePrefs({ volumeBoost: pct }, get().currentUser?.id);
      set({ volumeBoost: pct });
    },

    setReverb: (reverb) => {
      larkEngine.setReverb(reverb);
      savePrefs({ reverb }, get().currentUser?.id);
      set({ reverb });
    },

    setSleepTimer: (minutes) => {
      if (sleepInterval) { clearInterval(sleepInterval); sleepInterval = null; }
      if (!minutes) { set({ sleepMinutesLeft: null }); return; }
      set({ sleepMinutesLeft: minutes });
      sleepInterval = window.setInterval(() => {
        const left = get().sleepMinutesLeft;
        if (left === null) return;
        if (left <= 1) {
          if (sleepInterval) clearInterval(sleepInterval);
          sleepInterval = null;
          larkEngine.pause();
          set({ sleepMinutesLeft: null, isPlaying: false });
        } else {
          set({ sleepMinutesLeft: left - 1 });
        }
      }, 60_000);
    },

    loadLyrics: async (item) => {
      set({ lyricsLoading: true, lyricsSynced: [], lyricsPlain: null });
      try {
        const q = `${item.artist === 'Unknown Artist' ? '' : item.artist} ${item.title}`.trim();
        const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
          headers: { 'Lrclib-Client': 'PulsePlayer v1.0' },
        });
        if (!res.ok) { set({ lyricsLoading: false }); return; }
        const list = (await res.json()) as Array<{ syncedLyrics?: string; plainLyrics?: string }>;
        const hit = list.find((x) => x.syncedLyrics) ?? list.find((x) => x.plainLyrics);
        set({
          lyricsLoading: false,
          lyricsSynced: hit?.syncedLyrics ? parseLrc(hit.syncedLyrics) : [],
          lyricsPlain: hit?.plainLyrics ?? null,
        });
      } catch {
        set({ lyricsLoading: false });
      }
    },
  };
});