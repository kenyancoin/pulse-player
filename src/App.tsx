import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Music, Video, Globe, Sliders, Wrench, Search, FolderPlus, RefreshCw,
  Heart, Play, Pause, SkipForward, Disc3, Film, Plus, Trash2,
  Moon, Gauge, Palette, Folder, User, Disc, ListMusic, Upload,
  Sparkles, LayoutGrid, List, ImagePlus, X, Maximize2, Minimize2,
  Pin, Shuffle, GripHorizontal, ArrowUpDown, Download,
} from 'lucide-react';
import { larkEngine } from '@/audio/LarkEngine';
import { useLarkStore } from '@/store/useLarkStore';
import { EqualizerModal } from '@/components/EqualizerModal';
import { NowPlayingModal } from '@/components/NowPlayingModal';
import { DiscoverTab } from '@/components/DiscoverTab';
import { PulseLogo } from '@/components/PulseLogo';
import { AuthModal } from '@/components/AuthModal';
import { DownloadAppModal, useIsWebOnly } from '@/components/DownloadAppModal';
import {
  PULSE_THEMES,
  type BorderStyle,
  type FolderSortMode,
  type LarkThemeName,
  type MainTab,
  type MediaItem,
  type MusicSubTab,
} from '@/types/media';

const BORDER_OPTIONS: { id: BorderStyle; label: string; desc: string }[] = [
  { id: 'strolling', label: 'Strolling', desc: '360° Chasing Light Border' },
  { id: 'neon', label: 'Neon Glow', desc: 'Laser Tube Halo' },
  { id: 'none', label: 'No Borders', desc: 'Seamless Floating Glass' },
  { id: 'hairline', label: 'Hairline', desc: 'Ultra-Thin Minimalist' },
];

const FOLDER_SORTS: { id: FolderSortMode; label: string }[] = [
  { id: 'az', label: 'Name A–Z' },
  { id: 'za', label: 'Name Z–A' },
  { id: 'count', label: 'Most Songs' },
  { id: 'size', label: 'Largest Size' },
];

const THEME_GALLERY = Object.values(PULSE_THEMES).filter((x) => x.id !== 'custom');

const fmt = (s: number) => (!s || isNaN(s) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

export default function App() {
  const {
    currentUser, setAuthModalOpen, activeEmbed, setActiveEmbed, embedAudioOnly, setEmbedAudioOnly,
    items, playlists, pinnedFolders, folderSort, currentId, isPlaying, isScanning,
    speed, mainTab, musicSubTab, searchQuery, nowPlayingOpen,
    theme, customBgUrl, bgDim, borderStyle, layoutMode, sleepMinutesLeft,
    initApp, scanDefaultFolders, pickFolder, importWebFiles,
    playItem, playFolder, togglePlay, nextTrack, toggleFavorite,
    createPlaylist, addToPlaylist, removePlaylist, setFolderSort, togglePinFolder,
    setMainTab, setMusicSubTab, setSearchQuery, setNowPlayingOpen,
    setTheme, uploadCustomBg, setBgDim, setBorderStyle, setLayoutMode, setSpeed, setSleepTimer,
  } = useLarkStore();

  const isWebOnly = useIsWebOnly();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const embedCardRef = useRef<HTMLDivElement | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [playlistPickerFor, setPlaylistPickerFor] = useState<string | null>(null);
  const [styleDrawerOpen, setStyleDrawerOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [embedExpanded, setEmbedExpanded] = useState(false);
  const [embedPos, setEmbedPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    larkEngine.attachVideoElement(videoRef.current);
    void initApp();
  }, [initApp]);

  const startEmbedDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (embedExpanded || !embedCardRef.current) return;
    const rect = embedCardRef.current.getBoundingClientRect();
    const dx = e.clientX - rect.left;
    const dy = e.clientY - rect.top;

    const onMove = (ev: PointerEvent) => {
      const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, ev.clientX - dx));
      const y = Math.max(8, Math.min(window.innerHeight - rect.height - 8, ev.clientY - dy));
      setEmbedPos({ x, y });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const t = PULSE_THEMES[theme] ?? PULSE_THEMES.cars;
  const activeBgImage = theme === 'custom' && customBgUrl ? customBgUrl : t.imageUrl;
  const borderClass = `pulse-border-${borderStyle}`;
  const current = items.find((x) => x.id === currentId) ?? null;

  const cssVars = {
    '--pulse-primary': t.primary,
    '--pulse-secondary': t.secondary,
    '--pulse-glow': t.glow,
    backgroundColor: t.bg,
  } as CSSProperties;

  const audioItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((x) => {
      if (x.kind !== 'audio') return false;
      if (!q) return true;
      return (
        x.title.toLowerCase().includes(q) ||
        x.artist.toLowerCase().includes(q) ||
        x.album.toLowerCase().includes(q) ||
        x.folder.toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery]);

  const videoItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((x) => {
      if (x.kind !== 'video') return false;
      return !q || x.title.toLowerCase().includes(q) || x.folder.toLowerCase().includes(q);
    });
  }, [items, searchQuery]);

  const groupedList = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    const keyFn =
      musicSubTab === 'folders'
        ? (x: MediaItem) => x.folder
        : musicSubTab === 'artists'
          ? (x: MediaItem) => x.artist
          : (x: MediaItem) => x.album;

    for (const item of audioItems) {
      const k = keyFn(item);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(item);
    }

    const entries = Array.from(map.entries());
    const pinSet = new Set(pinnedFolders);

    return entries.sort(([nameA, listA], [nameB, listB]) => {
      if (musicSubTab === 'folders') {
        const pinA = pinSet.has(nameA) ? 1 : 0;
        const pinB = pinSet.has(nameB) ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;

        if (folderSort === 'za') return nameB.localeCompare(nameA);
        if (folderSort === 'count') return listB.length - listA.length;
        if (folderSort === 'size') {
          const sizeA = listA.reduce((acc, x) => acc + x.size, 0);
          const sizeB = listB.reduce((acc, x) => acc + x.size, 0);
          return sizeB - sizeA;
        }
      }
      return nameA.localeCompare(nameB);
    });
  }, [audioItems, musicSubTab, folderSort, pinnedFolders]);

  const displayedAudio = useMemo(() => {
    if (musicSubTab === 'favorites') return audioItems.filter((x) => x.isFavorite);
    if (selectedGroup && ['folders', 'artists', 'albums'].includes(musicSubTab)) {
      return groupedList.find(([k]) => k === selectedGroup)?.[1] ?? [];
    }
    if (musicSubTab === 'playlists' && activePlaylistId) {
      if (activePlaylistId === '__recent') {
        return [...audioItems].filter((x) => x.lastPlayedAt > 0).sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
      }
      if (activePlaylistId === '__most') {
        return [...audioItems].filter((x) => x.playCount > 0).sort((a, b) => b.playCount - a.playCount);
      }
      const pl = playlists.find((p) => p.id === activePlaylistId);
      return pl ? audioItems.filter((x) => pl.trackIds.includes(x.id)) : [];
    }
    return audioItems;
  }, [audioItems, musicSubTab, selectedGroup, groupedList, activePlaylistId, playlists]);

  const isDesktop = typeof window !== 'undefined' && Boolean(window.larkDesktop);

  return (
    <div style={cssVars} className="relative h-screen flex flex-col text-zinc-100 select-none overflow-hidden">
      {/* Full-Screen HD Picture Background */}
      {activeBgImage && (
        <div
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center transition-all duration-700"
          style={{ backgroundImage: `url(${activeBgImage})` }}
        />
      )}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
        style={{
          background: `linear-gradient(to bottom, rgba(4,6,10,${bgDim / 100}), rgba(4,6,10,${Math.min(0.95, (bgDim + 22) / 100)}))`,
        }}
      />

      {/* Top Bar */}
      <header className="relative z-20 px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3 flex-wrap backdrop-blur-xl bg-black/35">
        <div className="flex items-center gap-3">
          <PulseLogo size={40} primary={t.primary} secondary={t.secondary} animated={isPlaying || Boolean(activeEmbed)} />
          <div>
            <div className="font-black text-sm tracking-[0.24em] leading-none">PULSE</div>
            <div className="text-[10px] text-zinc-300 mt-0.5">{t.category} • {t.name}</div>
          </div>
        </div>

        <div className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter your local library..."
            className="w-full bg-black/40 border border-white/15 rounded-full pl-9 pr-4 py-1.5 text-xs outline-none focus:border-white/35 backdrop-blur-md"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setLayoutMode(layoutMode === 'list' ? 'grid' : 'list')}
            title="Switch List / Grid Layout"
            className="p-2 rounded-full bg-black/40 hover:bg-white/15 border border-white/15 text-zinc-200 cursor-pointer"
          >
            {layoutMode === 'list' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setStyleDrawerOpen((v) => !v)}
            className={`relative px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition backdrop-blur-xl ${borderClass}`}
            style={{ backgroundColor: t.surface }}
          >
            <Palette className="w-3.5 h-3.5" style={{ color: t.primary }} />
            <span>Themes</span>
          </button>

          {/* Website-Only Download / Get App Button (Hidden in .exe, .apk, and installed PWA) */}
          {isWebOnly && (
            <button
              onClick={() => setDownloadModalOpen(true)}
              className="px-3.5 py-1.5 rounded-full text-xs font-black text-zinc-950 flex items-center gap-1.5 cursor-pointer shadow-lg transition hover:scale-105"
              style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 16px ${t.glow}` }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Get App</span>
            </button>
          )}

          {isDesktop ? (
            <>
              <button
                onClick={() => void pickFolder()}
                className="px-3 py-1.5 rounded-full bg-black/40 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" style={{ color: t.primary }} />
                Scan
              </button>
              <button
                onClick={() => void scanDefaultFolders()}
                title="Rescan Music & Videos"
                className="p-2 rounded-full bg-black/40 hover:bg-white/15 border border-white/15 text-zinc-200 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              </button>
            </>
          ) : (
            <label className="px-3 py-1.5 rounded-full bg-black/40 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" style={{ color: t.primary }} />
              Add Media
              <input
                type="file"
                multiple
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => e.target.files && void importWebFiles(e.target.files)}
              />
            </label>
          )}

          <button
            onClick={() => setAuthModalOpen(true)}
            className={`relative px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition backdrop-blur-xl ${borderClass}`}
            style={{ backgroundColor: t.surface }}
          >
            {currentUser ? (
              <>
                <span
                  className="w-4 h-4 rounded-full text-[9px] font-black text-zinc-950 flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
                >
                  {currentUser.name[0].toUpperCase()}
                </span>
                <span className="max-w-[80px] truncate">{currentUser.name}</span>
              </>
            ) : (
              <>
                <User className="w-3.5 h-3.5" style={{ color: t.primary }} />
                <span>Sign In</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Visual Picture Theme + Border Studio Popover */}
      {styleDrawerOpen && (
        <div
          className={`fixed right-4 top-16 z-30 w-[340px] max-h-[78vh] overflow-y-auto rounded-3xl p-4 backdrop-blur-2xl shadow-2xl flex flex-col gap-4 ${borderClass}`}
          style={{ backgroundColor: 'rgba(8, 10, 16, 0.90)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">Picture Themes</span>
            <label
              className="px-2.5 py-1 rounded-full text-[11px] font-bold text-zinc-950 flex items-center gap-1 cursor-pointer shadow"
              style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Your Own Pic
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && void uploadCustomBg(e.target.files[0])}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {THEME_GALLERY.map((th) => {
              const active = theme === th.id;
              return (
                <button
                  key={th.id}
                  onClick={() => setTheme(th.id)}
                  className="relative h-20 rounded-2xl overflow-hidden text-left cursor-pointer border transition group"
                  style={
                    active
                      ? { borderColor: th.primary, boxShadow: `0 0 14px ${th.glow}` }
                      : { borderColor: 'rgba(255,255,255,0.12)' }
                  }
                >
                  <img src={th.imageUrl} alt={th.category} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className="relative z-10 h-full flex flex-col justify-end p-2">
                    <div className="text-[11px] font-bold leading-tight text-white">{th.category}</div>
                    <div className="text-[9px] text-zinc-300">{th.name}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {customBgUrl && (
            <button
              onClick={() => setTheme('custom')}
              className="relative h-16 rounded-2xl overflow-hidden text-left cursor-pointer border"
              style={theme === 'custom' ? { borderColor: t.primary, boxShadow: `0 0 14px ${t.glow}` } : { borderColor: 'rgba(255,255,255,0.15)' }}
            >
              <img src={customBgUrl} alt="Your Custom Photo" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/45" />
              <div className="relative z-10 h-full flex items-center px-3 text-xs font-bold text-white">
                ★ Your Custom Background
              </div>
            </button>
          )}

          <div>
            <div className="flex justify-between text-[11px] font-semibold text-zinc-300 mb-1">
              <span>Overlay Darkness</span>
              <span className="font-mono" style={{ color: t.primary }}>{bgDim}%</span>
            </div>
            <input
              type="range" min={15} max={85} value={bgDim}
              onChange={(e) => setBgDim(parseInt(e.target.value, 10))}
              style={{ accentColor: t.primary }}
              className="w-full cursor-pointer"
            />
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300 mb-2">Border Layout</div>
            <div className="grid grid-cols-2 gap-1.5">
              {BORDER_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setBorderStyle(b.id)}
                  className="px-2.5 py-2 rounded-xl text-left text-xs border cursor-pointer transition"
                  style={
                    borderStyle === b.id
                      ? { backgroundColor: t.glow, borderColor: t.primary, color: '#fff' }
                      : { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)', color: '#d4d4d8' }
                  }
                >
                  <div className="font-semibold">{b.label}</div>
                  <div className="text-[10px] text-zinc-400 truncate">{b.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-5 py-4 max-w-5xl w-full mx-auto">
        {mainTab === 'music' && (
          <div className="flex flex-col gap-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {([
                { id: 'songs', label: 'Songs' },
                { id: 'playlists', label: 'Playlists' },
                { id: 'folders', label: 'Folders' },
                { id: 'artists', label: 'Artists' },
                { id: 'albums', label: 'Albums' },
                { id: 'favorites', label: 'Favorites' },
              ] as { id: MusicSubTab; label: string }[]).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { setMusicSubTab(tab.id); setSelectedGroup(null); setActivePlaylistId(null); }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition backdrop-blur-md ${
                    musicSubTab === tab.id ? 'text-zinc-950 font-bold' : 'bg-black/35 border border-white/15 text-zinc-300 hover:text-white'
                  }`}
                  style={musicSubTab === tab.id ? { background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 14px ${t.glow}` } : undefined}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {musicSubTab === 'playlists' && !activePlaylistId && (
              <div className="flex flex-col gap-3">
                <form
                  onSubmit={(e) => { e.preventDefault(); if (newPlaylistName.trim()) { createPlaylist(newPlaylistName); setNewPlaylistName(''); } }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="Create a new playlist..."
                    className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs outline-none backdrop-blur-md"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-950 cursor-pointer"
                    style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
                  >
                    Create
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => setActivePlaylistId('__recent')}
                    className={`relative p-4 rounded-2xl text-left cursor-pointer backdrop-blur-xl transition hover:scale-[1.01] ${borderClass}`}
                    style={{ backgroundColor: t.surface }}
                  >
                    <ListMusic className="w-5 h-5 mb-2" style={{ color: t.primary }} />
                    <div className="font-semibold text-sm">Recently Played</div>
                    <div className="text-xs text-zinc-300">Auto-tracked history</div>
                  </button>
                  <button
                    onClick={() => setActivePlaylistId('__most')}
                    className={`relative p-4 rounded-2xl text-left cursor-pointer backdrop-blur-xl transition hover:scale-[1.01] ${borderClass}`}
                    style={{ backgroundColor: t.surface }}
                  >
                    <ListMusic className="w-5 h-5 mb-2" style={{ color: t.secondary }} />
                    <div className="font-semibold text-sm">Most Played</div>
                    <div className="text-xs text-zinc-300">Your top rotation</div>
                  </button>
                  {playlists.map((pl) => (
                    <div
                      key={pl.id}
                      onClick={() => setActivePlaylistId(pl.id)}
                      className={`relative p-4 rounded-2xl flex justify-between items-start cursor-pointer backdrop-blur-xl transition hover:scale-[1.01] ${borderClass}`}
                      style={{ backgroundColor: t.surface }}
                    >
                      <div>
                        <ListMusic className="w-5 h-5 mb-2" style={{ color: t.primary }} />
                        <div className="font-semibold text-sm">{pl.name}</div>
                        <div className="text-xs text-zinc-300">{pl.trackIds.length} songs</div>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); removePlaylist(pl.id); }} className="text-zinc-400 hover:text-red-400 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Folder Arrangement Controls */}
            {musicSubTab === 'folders' && !selectedGroup && (
              <div className="flex items-center justify-between flex-wrap gap-2 bg-black/35 border border-white/10 rounded-2xl px-3.5 py-2 backdrop-blur-md">
                <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-semibold">
                  <ArrowUpDown className="w-3.5 h-3.5" style={{ color: t.primary }} />
                  <span>Arrange Folders:</span>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {FOLDER_SORTS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setFolderSort(s.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                        folderSort === s.id ? 'text-zinc-950 font-bold' : 'bg-white/5 hover:bg-white/15 text-zinc-300'
                      }`}
                      style={folderSort === s.id ? { backgroundColor: t.primary } : undefined}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {['folders', 'artists', 'albums'].includes(musicSubTab) && !selectedGroup && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {groupedList.map(([groupName, list]) => {
                  const isPinned = pinnedFolders.includes(groupName);
                  const totalMb = (list.reduce((acc, x) => acc + x.size, 0) / (1024 * 1024)).toFixed(1);
                  return (
                    <div
                      key={groupName}
                      onClick={() => setSelectedGroup(groupName)}
                      className={`relative p-4 rounded-2xl flex flex-col gap-3 text-left cursor-pointer backdrop-blur-xl transition hover:scale-[1.01] ${borderClass}`}
                      style={{ backgroundColor: t.surface }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          {musicSubTab === 'folders' ? <Folder className="w-5 h-5 shrink-0" style={{ color: t.primary }} />
                            : musicSubTab === 'artists' ? <User className="w-5 h-5 shrink-0" style={{ color: t.primary }} />
                            : <Disc className="w-5 h-5 shrink-0" style={{ color: t.primary }} />}
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{groupName}</div>
                            <div className="text-xs text-zinc-300">{list.length} tracks • {totalMb} MB</div>
                          </div>
                        </div>

                        {musicSubTab === 'folders' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); togglePinFolder(groupName); }}
                            title={isPinned ? 'Unpin Folder' : 'Pin Folder to Top'}
                            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer shrink-0"
                            style={{ color: isPinned ? t.primary : '#71717a' }}
                          >
                            <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
                          </button>
                        )}
                      </div>

                      {musicSubTab === 'folders' && (
                        <div className="flex items-center gap-2 pt-1 border-t border-white/10" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => void playFolder(groupName, false)}
                            className="flex-1 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3" style={{ color: t.primary }} /> Play All
                          </button>
                          <button
                            onClick={() => void playFolder(groupName, true)}
                            className="flex-1 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Shuffle className="w-3 h-3" style={{ color: t.secondary }} /> Shuffle
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {(selectedGroup || activePlaylistId) && (
              <button
                onClick={() => { setSelectedGroup(null); setActivePlaylistId(null); }}
                className="self-start text-xs font-semibold px-3 py-1 rounded-full bg-black/40 border border-white/15 hover:bg-white/15 cursor-pointer"
              >
                ← Back
              </button>
            )}

            {((musicSubTab === 'songs' || musicSubTab === 'favorites') || selectedGroup || activePlaylistId) && (
              displayedAudio.length === 0 ? (
                <div className={`relative rounded-3xl p-12 text-center text-xs text-zinc-300 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
                  {isScanning
                    ? 'Scanning your Music folder...'
                    : 'No songs yet. Click "Discover" below to stream Kenya & Global hits, or "Add Media / Scan" above.'}
                </div>
              ) : layoutMode === 'grid' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {displayedAudio.map((item) => {
                    const active = item.id === currentId;
                    return (
                      <div
                        key={item.id}
                        onClick={() => void playItem(item.id)}
                        className={`relative rounded-2xl p-3 flex flex-col gap-2.5 cursor-pointer backdrop-blur-xl transition hover:scale-[1.02] ${
                          active ? borderClass : borderStyle === 'none' ? 'pulse-border-none' : 'border border-white/15'
                        }`}
                        style={{ backgroundColor: t.surface }}
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-black/45 flex items-center justify-center">
                          {item.artworkUrl ? (
                            <img src={item.artworkUrl} alt={item.title} className="w-full h-full object-cover" />
                          ) : (
                            <Disc3 className={`w-10 h-10 ${active && isPlaying ? 'animate-spin' : ''}`} style={{ color: t.primary }} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate" style={active ? { color: t.primary } : undefined}>{item.title}</div>
                          <div className="text-[11px] text-zinc-300 truncate">{item.artist}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {displayedAudio.map((item) => {
                    const active = item.id === currentId;
                    return (
                      <div
                        key={item.id}
                        onClick={() => void playItem(item.id)}
                        className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl cursor-pointer backdrop-blur-lg transition ${
                          active ? borderClass : borderStyle === 'none' ? 'pulse-border-none bg-black/25 hover:bg-black/45' : 'border border-white/10 bg-black/30 hover:bg-black/45'
                        }`}
                        style={active ? { backgroundColor: t.surface } : undefined}
                      >
                        <div className="w-11 h-11 rounded-xl overflow-hidden bg-black/50 flex items-center justify-center shrink-0">
                          {item.artworkUrl ? (
                            <img src={item.artworkUrl} alt={item.title} className="w-full h-full object-cover" />
                          ) : (
                            <Disc3 className="w-5 h-5" style={{ color: active ? t.primary : '#a1a1aa' }} />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate" style={active ? { color: t.primary } : undefined}>{item.title}</div>
                          <div className="text-xs text-zinc-300 truncate">{item.artist} • {item.folder}</div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 hidden sm:inline">{item.ext}</span>
                        <span className="text-xs font-mono text-zinc-400">{fmt(item.duration)}</span>
                        <button onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }} className="p-1.5 cursor-pointer">
                          <Heart className={`w-4 h-4 ${item.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-zinc-400 hover:text-white'}`} />
                        </button>
                        {playlists.length > 0 && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setPlaylistPickerFor(playlistPickerFor === item.id ? null : item.id); }}
                            className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                        {playlistPickerFor === item.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-10 top-10 z-20 bg-zinc-900 border border-white/15 rounded-xl p-2 shadow-xl flex flex-col gap-1 min-w-[140px]"
                          >
                            {playlists.map((pl) => (
                              <button
                                key={pl.id}
                                onClick={() => { addToPlaylist(pl.id, item.id); setPlaylistPickerFor(null); }}
                                className="text-left text-xs px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                              >
                                + {pl.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        )}

        {mainTab === 'video' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {videoItems.length === 0 ? (
              <div className={`col-span-full rounded-3xl p-14 text-center text-xs text-zinc-300 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
                No videos found in your Videos folder. Click &quot;Add Media / Scan&quot; to load video files.
              </div>
            ) : (
              videoItems.map((v) => (
                <div
                  key={v.id}
                  onClick={() => void playItem(v.id)}
                  className={`relative rounded-2xl p-4 flex flex-col gap-3 cursor-pointer backdrop-blur-xl transition hover:scale-[1.02] ${borderClass}`}
                  style={{ backgroundColor: t.surface }}
                >
                  <div className="h-28 rounded-xl bg-black/50 flex items-center justify-center">
                    <Film className="w-10 h-10" style={{ color: t.primary }} />
                  </div>
                  <div>
                    <div className="font-semibold text-sm truncate">{v.title}</div>
                    <div className="text-xs text-zinc-300">{v.ext} • {(v.size / (1024 * 1024)).toFixed(1)} MB</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {mainTab === 'discover' && <DiscoverTab accentHex={t.primary} />}

        {mainTab === 'equalizer' && <EqualizerModal />}

        {mainTab === 'tools' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={`relative rounded-3xl p-5 flex flex-col gap-4 sm:col-span-2 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Palette className="w-4 h-4" style={{ color: t.primary }} />
                  Picture Theme Gallery
                </div>
                <label
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold text-zinc-950 flex items-center gap-1.5 cursor-pointer shadow-lg"
                  style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
                >
                  <ImagePlus className="w-4 h-4" />
                  Upload Your Own Pic
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && void uploadCustomBg(e.target.files[0])}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {THEME_GALLERY.map((th) => {
                  const active = theme === th.id;
                  return (
                    <button
                      key={th.id}
                      onClick={() => setTheme(th.id as LarkThemeName)}
                      className="relative h-24 rounded-2xl overflow-hidden text-left cursor-pointer border transition group"
                      style={active ? { borderColor: th.primary, boxShadow: `0 0 18px ${th.glow}` } : { borderColor: 'rgba(255,255,255,0.12)' }}
                    >
                      <img src={th.imageUrl} alt={th.category} className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                      <div className="relative z-10 h-full flex flex-col justify-end p-2.5">
                        <div className="text-xs font-bold text-white">{th.category}</div>
                        <div className="text-[10px] text-zinc-300">{th.name}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`relative rounded-3xl p-5 flex flex-col gap-3 sm:col-span-2 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
              <div className="flex items-center gap-2 font-bold text-sm"><Sparkles className="w-4 h-4" style={{ color: t.primary }} /> Classy Border &amp; Frame Styles</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {BORDER_OPTIONS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setBorderStyle(b.id)}
                    className="p-3 rounded-2xl text-left text-xs border cursor-pointer transition"
                    style={
                      borderStyle === b.id
                        ? { borderColor: t.primary, backgroundColor: t.glow, color: '#fff' }
                        : { borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(0,0,0,0.35)', color: '#d4d4d8' }
                    }
                  >
                    <div className="font-bold">{b.label}</div>
                    <div className="text-[10px] text-zinc-300 mt-0.5">{b.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className={`relative rounded-3xl p-5 flex flex-col gap-3 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
              <div className="flex items-center gap-2 font-bold text-sm"><Moon className="w-4 h-4" style={{ color: t.primary }} /> Sleep Timer</div>
              <div className="flex flex-wrap gap-2">
                {[null, 15, 30, 45, 60].map((m) => (
                  <button
                    key={String(m)}
                    onClick={() => setSleepTimer(m)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={
                      sleepMinutesLeft === m
                        ? { backgroundColor: t.glow, borderColor: t.primary, color: '#fff' }
                        : { backgroundColor: 'rgba(0,0,0,0.35)', borderColor: 'rgba(255,255,255,0.1)', color: '#d4d4d8' }
                    }
                  >
                    {m ? `${m} min` : 'Off'}
                  </button>
                ))}
              </div>
            </div>

            <div className={`relative rounded-3xl p-5 flex flex-col gap-3 backdrop-blur-xl ${borderClass}`} style={{ backgroundColor: t.surface }}>
              <div className="flex justify-between font-bold text-sm">
                <span className="flex items-center gap-2"><Gauge className="w-4 h-4" style={{ color: t.primary }} /> Playback Speed</span>
                <span className="font-mono" style={{ color: t.primary }}>{speed}x</span>
              </div>
              <input
                type="range" min={0.5} max={2} step={0.1} value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                style={{ accentColor: t.primary }}
                className="w-full cursor-pointer"
              />
            </div>
          </div>
        )}
      </main>

      {/* Persistent Video Element */}
      <video
        ref={videoRef}
        crossOrigin="anonymous"
        controls
        className={
          nowPlayingOpen && current?.kind === 'video'
            ? `fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-3xl max-h-[340px] rounded-2xl bg-black shadow-2xl ${borderClass}`
            : 'fixed w-0 h-0 opacity-0 pointer-events-none'
        }
      />

      {/* Movable & Minimizable In-App Full Song Player (Audio-Only Bar by default!) */}
      {activeEmbed && (
        <div
          ref={embedCardRef}
          style={{
            backgroundColor: 'rgba(8, 10, 18, 0.94)',
            ...(embedExpanded
              ? {}
              : embedPos
                ? { left: embedPos.x, top: embedPos.y, right: 'auto', bottom: 'auto' }
                : { right: 16, bottom: 76 }),
          }}
          className={
            embedExpanded
              ? `fixed inset-4 md:inset-16 z-40 rounded-3xl overflow-hidden shadow-2xl flex flex-col backdrop-blur-2xl ${borderClass}`
              : `fixed z-40 w-[310px] sm:w-[340px] rounded-2xl overflow-hidden shadow-2xl flex flex-col backdrop-blur-2xl ${borderClass}`
          }
        >
          {/* Drag Handle Header */}
          <div
            onPointerDown={startEmbedDrag}
            className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 cursor-move touch-none"
          >
            <div className="flex items-center gap-2 min-w-0 pr-2">
              <GripHorizontal className="w-4 h-4 text-zinc-500 shrink-0" />
              <Disc3 className="w-4 h-4 animate-spin shrink-0" style={{ color: t.primary }} />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate" style={{ color: t.primary }}>{activeEmbed.title}</div>
                <div className="text-[10px] text-zinc-400 truncate">
                  {activeEmbed.artist} • {embedAudioOnly ? 'Full Audio' : 'Video'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
              <button
                onClick={() => {
                  setEmbedAudioOnly(!embedAudioOnly);
                  if (!embedAudioOnly) setEmbedExpanded(false);
                }}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-zinc-200 cursor-pointer"
                title={embedAudioOnly ? 'Show Video' : 'Minimize to Audio Bar'}
              >
                {embedAudioOnly ? 'Video' : 'Audio'}
              </button>

              {!embedAudioOnly && (
                <button
                  onClick={() => setEmbedExpanded((v) => !v)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300 cursor-pointer"
                  title={embedExpanded ? 'Restore Size' : 'Full Theater'}
                >
                  {embedExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              )}

              <button
                onClick={() => { setActiveEmbed(null); setEmbedExpanded(false); }}
                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 cursor-pointer"
                title="Stop & Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <iframe
            key={activeEmbed.videoId}
            src={`https://www.youtube.com/embed/${activeEmbed.videoId}?autoplay=1&rel=0`}
            title={`${activeEmbed.artist} - ${activeEmbed.title}`}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className={
              embedAudioOnly
                ? 'w-1 h-1 opacity-0 pointer-events-none absolute -z-10'
                : embedExpanded
                  ? 'w-full flex-1 border-0 bg-black'
                  : 'w-full h-[185px] border-0 bg-black'
            }
          />
        </div>
      )}

      <DownloadAppModal open={downloadModalOpen} onClose={() => setDownloadModalOpen(false)} />
      <AuthModal />
      <NowPlayingModal />

      {/* Floating Mini-Player */}
      {current && !activeEmbed && (
        <div
          onClick={() => setNowPlayingOpen(true)}
          className={`relative z-20 mx-3 mb-2 rounded-2xl backdrop-blur-2xl px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition max-w-5xl w-[calc(100%-1.5rem)] self-center ${borderClass}`}
          style={{ backgroundColor: t.surface }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-black/45 flex items-center justify-center shrink-0">
              {current.artworkUrl ? (
                <img src={current.artworkUrl} alt={current.title} className="w-full h-full object-cover" />
              ) : (
                <Disc3 className={`w-5 h-5 ${isPlaying ? 'animate-spin' : ''}`} style={{ color: t.primary }} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{current.title}</div>
              <div className="text-xs text-zinc-300 truncate">{current.artist}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); void togglePlay(); }}
              className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-950 cursor-pointer"
              style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, boxShadow: `0 0 16px ${t.glow}` }}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); void nextTrack(); }}
              className="p-2 text-zinc-200 hover:text-white cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom 5-Tab Navigation Bar */}
      <nav className="relative z-20 border-t border-white/10 bg-black/55 backdrop-blur-2xl px-4 py-2 grid grid-cols-5 max-w-5xl w-full mx-auto">
        {([
          { id: 'music', label: 'Music', icon: Music },
          { id: 'video', label: 'Video', icon: Video },
          { id: 'discover', label: 'Discover', icon: Globe },
          { id: 'equalizer', label: 'Equalizer', icon: Sliders },
          { id: 'tools', label: 'Tools', icon: Wrench },
        ] as { id: MainTab; label: string; icon: typeof Music }[]).map((tab) => {
          const Icon = tab.icon;
          const active = mainTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setMainTab(tab.id)}
              className="flex flex-col items-center gap-1 py-1 text-[11px] font-semibold cursor-pointer transition"
              style={{ color: active ? t.primary : '#a1a1aa' }}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}