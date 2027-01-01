import {
  GalleryWallpaper,
  LauncherProfile,
  TvAppShortcut,
  WidgetsMap,
} from '../types/launcher';

export const GALLERY_WALLPAPERS: GalleryWallpaper[] = [
  {
    id: 'chalk_cliffs',
    titleFa: 'صخره‌های سفید ساحلی',
    titleEn: 'Chalk Cliffs Coast',
    subtitle: 'Coastal Horizon · 4K UHD',
    url: './assets/aistudio/jonah-geurs-xyijWoiXFvQ-unsplash__1__c02fb0f5.jpg',
    resolution: '4K UHD',
  },
  {
    id: 'obsidian_pavilion',
    titleFa: 'عمارت بتنی روی آب',
    titleEn: 'Obsidian Water Pavilion',
    subtitle: 'Architectural Twilight · 4K UHD',
    url: './src/assets/images/tv_wall_obsidian_architecture_1797358893343.jpg',
    resolution: '3840 × 2160',
  },
  {
    id: 'alpine_mist',
    titleFa: 'قله‌های مه‌آلود آلپ',
    titleEn: 'Alpine Mist Horizon',
    subtitle: 'Blue Hour Ridge · 4K UHD',
    url: './src/assets/images/tv_wall_alpine_mist_1797358890581.jpg',
    resolution: '3840 × 2160',
  },
  {
    id: 'nordic_fjord',
    titleFa: 'نشیمن نوردیک رو به آبدره',
    titleEn: 'Nordic Fjord Sanctuary',
    subtitle: 'Warm Minimal Interior · 4K UHD',
    url: './src/assets/images/tv_wall_nordic_interior_1797358890570.jpg',
    resolution: '3840 × 2160',
  },
  {
    id: 'desert_dunes',
    titleFa: 'تپه‌های شنی در گرگ‌ومیش',
    titleEn: 'Sculptural Desert Dunes',
    subtitle: 'Twilight Geometry · 4K UHD',
    url: './src/assets/images/tv_wall_desert_dunes_1797358890549.jpg',
    resolution: '3840 × 2160',
  },
  {
    id: 'ocean_monolith',
    titleFa: 'صخره‌های اقیانوس آرام',
    titleEn: 'Basalt Sea Monoliths',
    subtitle: 'Long Exposure Dawn · 4K UHD',
    url: './src/assets/images/tv_wall_ocean_monolith_1797358891517.jpg',
    resolution: '3840 × 2160',
  },
];

export const DEFAULT_WIDGETS: WidgetsMap = {
  clock: {
    enabled: false,
    col: 1,
    row: 1,
    colSpan: 5,
    rowSpan: 2,
    variant: 'editorial',
  },
  weather: {
    enabled: false,
    col: 9,
    row: 1,
    colSpan: 4,
    rowSpan: 2,
    variant: 'forecast',
  },
  calendar: {
    enabled: false,
    col: 9,
    row: 3,
    colSpan: 4,
    rowSpan: 2,
    variant: 'month',
  },
  note: {
    enabled: false,
    col: 1,
    row: 3,
    colSpan: 5,
    rowSpan: 1,
    variant: 'minimal',
  },
};

export const LAYOUT_PRESETS: Array<{
  id: string;
  labelFa: string;
  labelEn: string;
  widgets: WidgetsMap;
}> = [
  {
    id: 'pure_cinema',
    labelFa: 'بدون ویجت (تمام‌صفحه مینیمال)',
    labelEn: 'Pure Minimal (No Widgets)',
    widgets: DEFAULT_WIDGETS,
  },
  {
    id: 'classic_minimal',
    labelFa: 'مینیمال کلاسیک (چپ و راست)',
    labelEn: 'Classic Asymmetric',
    widgets: {
      clock: { enabled: true, col: 1, row: 1, colSpan: 5, rowSpan: 2, variant: 'editorial' },
      weather: { enabled: true, col: 9, row: 1, colSpan: 4, rowSpan: 2, variant: 'forecast' },
      calendar: { enabled: true, col: 9, row: 3, colSpan: 4, rowSpan: 2, variant: 'month' },
      note: { enabled: true, col: 1, row: 3, colSpan: 5, rowSpan: 1, variant: 'minimal' },
    },
  },
  {
    id: 'cinema_focus',
    labelFa: 'سینمایی خلوت (ساعت و آب‌وهوا)',
    labelEn: 'Cinema Minimal',
    widgets: {
      clock: { enabled: true, col: 1, row: 1, colSpan: 4, rowSpan: 2, variant: 'analog' },
      weather: { enabled: true, col: 10, row: 1, colSpan: 3, rowSpan: 1, variant: 'compact' },
      calendar: { enabled: true, col: 1, row: 3, colSpan: 4, rowSpan: 1, variant: 'day' },
      note: { enabled: false, col: 1, row: 4, colSpan: 4, rowSpan: 1, variant: 'minimal' },
    },
  },
];

export const DEFAULT_PROFILE: LauncherProfile = {
  id: 'default',
  ownerId: 'local',
  name: 'Atabak tv',
  language: 'en',
  themeAccent: '#FFFFFF',
  wallpaperId: 'chalk_cliffs',
  customWallpaperUrl: '',
  wallpaperSource: 'gallery',
  screensaverIdleSec: 120,
  screensaverTransitionSec: 18,
  screensaverSource: 'mixed',
  screensaverShowClock: true,
  weatherCity: 'Tehran',
  weatherLat: 35.6892,
  weatherLon: 51.389,
  autoUpdateEnabled: true,
  autoUpdateIntervalSec: 60,
  noteText: 'Home Cinema · 4K Direct Playback',
  widgets: DEFAULT_WIDGETS,
};

export const DEFAULT_APPS: TvAppShortcut[] = [
  {
    id: 'smarttube',
    ownerId: 'local',
    title: 'SmartTube',
    packageName: 'com.teamsmart.videomanager.tv',
    launchUrl: 'https://www.youtube.com/tv',
    iconKey: 'youtube',
    accentColor: '#FFFFFF',
    order: 1,
  },
  {
    id: 'netflix',
    ownerId: 'local',
    title: 'Netflix',
    packageName: 'com.netflix.ninja',
    launchUrl: 'https://www.netflix.com',
    iconKey: 'film',
    accentColor: '#FFFFFF',
    order: 2,
  },
  {
    id: 'plex',
    ownerId: 'local',
    title: 'Plex',
    packageName: 'com.plexapp.android',
    launchUrl: 'https://app.plex.tv',
    iconKey: 'play',
    accentColor: '#FFFFFF',
    order: 3,
  },
  {
    id: 'stremio',
    ownerId: 'local',
    title: 'Stremio',
    packageName: 'com.stremio.one',
    launchUrl: 'https://web.stremio.com',
    iconKey: 'clapperboard',
    accentColor: '#FFFFFF',
    order: 4,
  },
  {
    id: 'kodi',
    ownerId: 'local',
    title: 'Kodi',
    packageName: 'org.xbmc.kodi',
    launchUrl: '',
    iconKey: 'hard-drive',
    accentColor: '#FFFFFF',
    order: 5,
  },
  {
    id: 'spotify',
    ownerId: 'local',
    title: 'Spotify',
    packageName: 'com.spotify.tv.android',
    launchUrl: 'https://open.spotify.com',
    iconKey: 'music',
    accentColor: '#FFFFFF',
    order: 6,
  },
];

export const PRESET_CITIES = [
  { name: 'Tehran', country: 'Iran', latitude: 35.6892, longitude: 51.389 },
  { name: 'Mashhad', country: 'Iran', latitude: 36.2605, longitude: 59.6168 },
  { name: 'Isfahan', country: 'Iran', latitude: 32.6539, longitude: 51.666 },
  { name: 'Shiraz', country: 'Iran', latitude: 29.5926, longitude: 52.5836 },
  { name: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784 },
  { name: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708 },
  { name: 'London', country: 'UK', latitude: 51.5072, longitude: -0.1276 },
];

export const ACCENT_SWATCHES = [
  { hex: '#FFFFFF', label: 'Pure White' },
  { hex: '#E5B869', label: 'Champagne Gold' },
  { hex: '#E2E8F0', label: 'Platinum Silver' },
  { hex: '#38BDF8', label: 'Crystal Blue' },
  { hex: '#34D399', label: 'Calm Emerald' },
  { hex: '#FB7185', label: 'Warm Coral' },
];
