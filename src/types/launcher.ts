export type LauncherLanguage = 'fa' | 'en';

export type WidgetId = 'clock' | 'calendar' | 'weather' | 'note';

export interface WidgetConfig {
  enabled: boolean;
  col: number; // 1..12
  row: number; // 1..4
  colSpan: number; // 2..12
  rowSpan: number; // 1..4
  variant: string;
}

export interface WidgetsMap {
  clock: WidgetConfig;
  calendar: WidgetConfig;
  weather: WidgetConfig;
  note: WidgetConfig;
}

export type WallpaperSource = 'gallery' | 'url' | 'local_usb';
export type ScreensaverSource = 'gallery' | 'local_usb' | 'mixed';

export interface LauncherProfile {
  id: string;
  ownerId: string;
  name: string;
  language: LauncherLanguage;
  themeAccent: string;
  wallpaperId: string;
  customWallpaperUrl: string;
  wallpaperSource: WallpaperSource;
  screensaverIdleSec: number;
  screensaverTransitionSec: number;
  screensaverSource: ScreensaverSource;
  screensaverShowClock: boolean;
  weatherCity: string;
  weatherLat: number;
  weatherLon: number;
  autoUpdateEnabled: boolean;
  autoUpdateIntervalSec: number;
  noteText: string;
  widgets: WidgetsMap;
}

export interface TvAppShortcut {
  id: string;
  ownerId: string;
  title: string;
  packageName: string;
  launchUrl: string;
  iconKey: string;
  accentColor: string;
  customIconUrl?: string;
  order: number;
  iconDataUrl?: string;
  isAutoDetected?: boolean;
}

export interface CloudMediaItem {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  mediaType: 'image' | 'video';
  usage: 'wallpaper' | 'screensaver' | 'both';
  resolutionLabel: string;
}

export interface LocalUsbMediaItem {
  id: string;
  name: string;
  relativePath: string;
  mediaType: 'image' | 'video';
  objectUrl: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  sourceKind: 'fs_handle' | 'file_input' | 'android_bridge';
}

export interface GalleryWallpaper {
  id: string;
  titleFa: string;
  titleEn: string;
  subtitle: string;
  url: string;
  resolution: string;
}

export interface WeatherForecastDay {
  dateIso: string;
  tempMax: number;
  tempMin: number;
  weatherCode: number;
}

export interface WeatherData {
  city: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  isDay: boolean;
  fetchedAt: number;
  daily: WeatherForecastDay[];
}

export interface CitySearchResult {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface VersionInfo {
  name: string;
  buildId: string;
  bootedAt: string;
  appUrl: string;
  mode: string;
}
