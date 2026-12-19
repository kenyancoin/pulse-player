export type MediaKind = 'audio' | 'video';
export type MainTab = 'music' | 'video' | 'discover' | 'equalizer' | 'tools';
export type MusicSubTab = 'songs' | 'playlists' | 'folders' | 'artists' | 'albums' | 'favorites';
export type RepeatMode = 'all' | 'one' | 'off';
export type FolderSortMode = 'az' | 'za' | 'count' | 'size';

export type LarkPresetName =
  | 'normal'
  | 'classical'
  | 'dance'
  | 'flat'
  | 'folk'
  | 'heavyMetal'
  | 'hipHop'
  | 'jazz'
  | 'pop'
  | 'rock';

export type ReverbPreset = 'none' | 'smallRoom' | 'mediumHall' | 'largeArena';

export type LarkThemeName =
  | 'nature'
  | 'cars'
  | 'scaryMasks'
  | 'animals'
  | 'wildlife'
  | 'forests'
  | 'solarSystem'
  | 'terrains'
  | 'cities'
  | 'buildings'
  | 'custom';

export type BorderStyle = 'strolling' | 'neon' | 'none' | 'hairline';
export type LayoutMode = 'list' | 'grid';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  mode: 'local' | 'cloud';
  createdAt: number;
}

export interface ActiveEmbed {
  videoId: string;
  title: string;
  artist: string;
}

export interface PulseThemeConfig {
  id: LarkThemeName;
  name: string;
  category: string;
  imageUrl: string;
  bg: string;
  surface: string;
  primary: string;
  secondary: string;
  glow: string;
}

export const PULSE_THEMES: Record<LarkThemeName, PulseThemeConfig> = {
  nature: {
    id: 'nature',
    name: 'Alpine Falls',
    category: 'Nature',
    imageUrl: 'https://images.unsplash.com/photo-1764481820714-5b4c21833dd9?auto=format&fit=crop&w=1920&q=80',
    bg: '#061012',
    surface: 'rgba(8, 20, 24, 0.62)',
    primary: '#34d399',
    secondary: '#38bdf8',
    glow: 'rgba(52, 211, 153, 0.35)',
  },
  cars: {
    id: 'cars',
    name: 'Midnight Apex',
    category: 'Cars',
    imageUrl: 'https://images.unsplash.com/photo-1749746817539-95877411b688?auto=format&fit=crop&w=1920&q=80',
    bg: '#09050b',
    surface: 'rgba(16, 10, 22, 0.64)',
    primary: '#fb7185',
    secondary: '#38bdf8',
    glow: 'rgba(251, 113, 133, 0.38)',
  },
  scaryMasks: {
    id: 'scaryMasks',
    name: 'Phantom Mask',
    category: 'Scary Masks',
    imageUrl: 'https://images.unsplash.com/photo-1698846070698-576f948252de?auto=format&fit=crop&w=1920&q=80',
    bg: '#080204',
    surface: 'rgba(20, 6, 10, 0.68)',
    primary: '#ef4444',
    secondary: '#f97316',
    glow: 'rgba(239, 68, 68, 0.42)',
  },
  animals: {
    id: 'animals',
    name: 'Shadow Panther',
    category: 'Animals',
    imageUrl: 'https://images.unsplash.com/photo-1748195904721-8fcf448c9565?auto=format&fit=crop&w=1920&q=80',
    bg: '#060709',
    surface: 'rgba(14, 16, 20, 0.66)',
    primary: '#2dd4bf',
    secondary: '#a3e635',
    glow: 'rgba(45, 212, 191, 0.34)',
  },
  wildlife: {
    id: 'wildlife',
    name: 'Savanna King',
    category: 'Wildlife',
    imageUrl: 'https://images.unsplash.com/photo-1516642499105-492ff3ac521b?auto=format&fit=crop&w=1920&q=80',
    bg: '#100a04',
    surface: 'rgba(24, 16, 8, 0.64)',
    primary: '#fbbf24',
    secondary: '#fb923c',
    glow: 'rgba(251, 191, 36, 0.36)',
  },
  forests: {
    id: 'forests',
    name: 'Misty Pines',
    category: 'Forests',
    imageUrl: 'https://images.unsplash.com/photo-1768808520785-a4ce8c12c335?auto=format&fit=crop&w=1920&q=80',
    bg: '#060d09',
    surface: 'rgba(10, 22, 16, 0.64)',
    primary: '#4ade80',
    secondary: '#fde047',
    glow: 'rgba(74, 222, 128, 0.34)',
  },
  solarSystem: {
    id: 'solarSystem',
    name: 'Cosmic Rings',
    category: 'Solar System',
    imageUrl: 'https://images.unsplash.com/photo-1776780375035-63cb67f9aa0e?auto=format&fit=crop&w=1920&q=80',
    bg: '#040510',
    surface: 'rgba(10, 12, 28, 0.64)',
    primary: '#38bdf8',
    secondary: '#c084fc',
    glow: 'rgba(56, 189, 248, 0.38)',
  },
  terrains: {
    id: 'terrains',
    name: 'Volcanic Canyon',
    category: 'Terrains',
    imageUrl: 'https://images.unsplash.com/photo-1760726289595-a8f79b497618?auto=format&fit=crop&w=1920&q=80',
    bg: '#0f060c',
    surface: 'rgba(24, 10, 18, 0.64)',
    primary: '#f472b6',
    secondary: '#fb923c',
    glow: 'rgba(244, 114, 182, 0.35)',
  },
  cities: {
    id: 'cities',
    name: 'Neon Skyline',
    category: 'Cities',
    imageUrl: 'https://images.unsplash.com/photo-1757705760133-b39c479dc236?auto=format&fit=crop&w=1920&q=80',
    bg: '#050814',
    surface: 'rgba(10, 14, 30, 0.64)',
    primary: '#22d3ee',
    secondary: '#f43f5e',
    glow: 'rgba(34, 211, 238, 0.38)',
  },
  buildings: {
    id: 'buildings',
    name: 'Prism Tower',
    category: 'Buildings',
    imageUrl: 'https://images.unsplash.com/photo-1774128718004-9dd83091e7df?auto=format&fit=crop&w=1920&q=80',
    bg: '#050712',
    surface: 'rgba(12, 16, 32, 0.64)',
    primary: '#818cf8',
    secondary: '#38bdf8',
    glow: 'rgba(129, 140, 248, 0.38)',
  },
  custom: {
    id: 'custom',
    name: 'Your Photo',
    category: 'Custom',
    imageUrl: '',
    bg: '#090b10',
    surface: 'rgba(14, 16, 24, 0.62)',
    primary: '#38bdf8',
    secondary: '#f472b6',
    glow: 'rgba(56, 189, 248, 0.36)',
  },
};

export interface MediaItem {
  id: string;
  name: string;
  title: string;
  artist: string;
  album: string;
  folder: string;
  ext: string;
  kind: MediaKind;
  duration: number;
  size: number;
  url: string;
  artworkUrl: string | null;
  isFavorite: boolean;
  playCount: number;
  lastPlayedAt: number;
}

export interface DiscoverTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  duration: number;
  artworkUrl: string | null;
  streamUrl: string | null;
  downloadUrl: string | null;
  downloadable: boolean;
  isPreview?: boolean;
  externalUrl?: string;
  source: 'charts' | 'audius' | 'archive';
  ext: string;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface RawScannedFile {
  id: string;
  name: string;
  filePath: string;
  folder: string;
  ext: string;
  kind: MediaKind;
  size: number;
  url: string;
}

declare global {
  interface Window {
    larkDesktop?: {
      scanDefaults: () => Promise<RawScannedFile[]>;
      pickFolder: () => Promise<RawScannedFile[]>;
      fetchJson: <T = unknown>(url: string) => Promise<T>;
      findYtId: (query: string) => Promise<string | null>;
      downloadTrack: (payload: { url: string; filename: string }) => Promise<RawScannedFile>;
    };
  }
}