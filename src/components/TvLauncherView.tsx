import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  HardDrive,
  MonitorPlay,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { GALLERY_WALLPAPERS } from '../data/presets';
import {
  CloudMediaItem,
  LauncherProfile,
  LocalUsbMediaItem,
  TvAppShortcut,
  WeatherData,
} from '../types/launcher';
import { AppIconGlyph } from './AppIconGlyph';
import {
  CalendarWidget,
  ClockWidget,
  NoteWidget,
  WeatherWidget,
} from './TvWidgets';

export const TvLauncherView: React.FC<{
  profile: LauncherProfile;
  apps: TvAppShortcut[];
  detectedApps: TvAppShortcut[];
  isNativeTvBridge: boolean;
  cloudMedia: CloudMediaItem[];
  localUsbMedia: LocalUsbMediaItem[];
  usbFolderName: string | null;
  usbNeedsPermission: boolean;
  onRequestUsbPermission: () => void;
  weather: WeatherData | null;
  weatherLoading: boolean;
  user: User | null;
  onSignIn: () => void;
  onOpenControlPanel: () => void;
  onStartScreensaver: () => void;
  otaPendingVersion: string | null;
  onApplyOtaUpdate: () => void;
}> = ({
  profile,
  apps,
  detectedApps,
  isNativeTvBridge,
  cloudMedia,
  localUsbMedia,
  usbFolderName,
  usbNeedsPermission,
  onRequestUsbPermission,
  weather,
  weatherLoading,
  user,
  onSignIn,
  onOpenControlPanel,
  onStartScreensaver,
  otaPendingVersion,
  onApplyOtaUpdate,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [focusedZone, setFocusedZone] = useState<'top' | 'dock'>('dock');
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [launchToast, setLaunchToast] = useState<string | null>(null);
  const appRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const topRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const lang = profile.language;
  const sortedApps = useMemo(() => {
    const manualSorted = [...apps].sort((a, b) => a.order - b.order);
    if (!isNativeTvBridge || detectedApps.length === 0) {
      return manualSorted;
    }
    const overrideByPkg = new Map<string, TvAppShortcut>();
    manualSorted.forEach((m) => {
      if (m.packageName) overrideByPkg.set(m.packageName, m);
    });
    const mergedDetected = detectedApps.map((det) => {
      const custom = overrideByPkg.get(det.packageName);
      if (!custom) return det;
      return {
        ...det,
        iconKey: custom.iconKey || det.iconKey,
        accentColor: custom.accentColor || det.accentColor,
        customIconUrl: custom.customIconUrl || det.customIconUrl,
      };
    });
    const detectedPkgs = new Set(detectedApps.map((d) => d.packageName));
    const customWebExtras = manualSorted.filter(
      (m) => m.launchUrl && (!m.packageName || !detectedPkgs.has(m.packageName))
    );
    return [...mergedDetected, ...customWebExtras];
  }, [apps, detectedApps, isNativeTvBridge]);

  const hasAnyWidget =
    profile.widgets.clock.enabled ||
    profile.widgets.weather.enabled ||
    profile.widgets.calendar.enabled ||
    profile.widgets.note.enabled;

  // Determine active 4K wallpaper (image or video!)
  const activeWallpaper = useMemo(() => {
    if (profile.wallpaperSource === 'local_usb') {
      const usbMatch =
        localUsbMedia.find((m) => m.id === profile.wallpaperId) ||
        localUsbMedia.find((m) => m.mediaType === 'image') ||
        localUsbMedia[0];
      if (usbMatch) {
        return { url: usbMatch.objectUrl, mediaType: usbMatch.mediaType };
      }
    }
    if (profile.wallpaperSource === 'url') {
      if (profile.customWallpaperUrl) {
        const isVid = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(profile.customWallpaperUrl);
        return {
          url: profile.customWallpaperUrl,
          mediaType: (isVid ? 'video' : 'image') as 'image' | 'video',
        };
      }
      const cloudMatch = cloudMedia.find((m) => m.id === profile.wallpaperId);
      if (cloudMatch) {
        return { url: cloudMatch.url, mediaType: cloudMatch.mediaType };
      }
    }
    const galleryMatch =
      GALLERY_WALLPAPERS.find((w) => w.id === profile.wallpaperId) ||
      GALLERY_WALLPAPERS[0];
    return { url: galleryMatch.url, mediaType: 'image' as const };
  }, [profile, localUsbMedia, cloudMedia]);

  // D-pad / TV remote arrow key navigation
  useEffect(() => {
    const topCount = usbNeedsPermission || !user ? 4 : 3;
    const dockCount = sortedApps.length;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const isRtl = lang === 'fa';
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedZone('top');
        setFocusedIndex((idx) => Math.min(idx, topCount - 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedZone('dock');
        setFocusedIndex((idx) => Math.min(idx, Math.max(0, dockCount - 1)));
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const delta =
          (e.key === 'ArrowRight' ? 1 : -1) * (isRtl ? -1 : 1);
        const max = focusedZone === 'top' ? topCount : dockCount;
        if (max > 0) {
          setFocusedIndex((idx) => (idx + delta + max) % max);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (focusedZone === 'top') {
          topRefs.current[focusedIndex]?.click();
        } else {
          appRefs.current[focusedIndex]?.click();
        }
      } else if (e.key.toLowerCase() === 's') {
        onStartScreensaver();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusedZone, focusedIndex, sortedApps.length, lang, usbNeedsPermission, user, onStartScreensaver]);

  const handleLaunchApp = (app: TvAppShortcut) => {
    if (app.packageName && window.SolisTVBridge?.launchApp) {
      const ok = window.SolisTVBridge.launchApp(app.packageName);
      if (ok) return;
    }
    if (app.launchUrl) {
      const link = document.createElement('a');
      link.href = app.launchUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
      return;
    }
    setLaunchToast(
      lang === 'fa'
        ? `دستور اجرای ${app.title} (${app.packageName || 'Android Package'}) ارسال شد`
        : `Launch intent dispatched for ${app.title} (${app.packageName})`
    );
    setTimeout(() => setLaunchToast(null), 3500);
  };

  return (
    <div
      dir={lang === 'fa' ? 'rtl' : 'ltr'}
      className="relative min-h-screen w-full overflow-hidden bg-[#050507] text-[#F4F4F5] flex flex-col justify-between select-none"
    >
      {/* 4K Background Layer */}
      <div className="absolute inset-0 z-0">
        {activeWallpaper.mediaType === 'video' ? (
          <video
            key={activeWallpaper.url}
            src={activeWallpaper.url}
            autoPlay
            muted
            loop
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <img
            key={activeWallpaper.url}
            src={activeWallpaper.url}
            alt="4K TV Wallpaper"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-opacity duration-700"
          />
        )}
        {/* Multi-stop cinematic scrim ensuring WCAG AA legibility across bright & dark 4K wallpapers */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/5 to-black/70" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 flex items-center justify-between gap-6 px-6 lg:px-10 pt-5 pb-3">
        <div className="flex items-center gap-4 min-w-0">
          <span className="text-base font-medium tracking-[0.06em] font-display text-white drop-shadow-sm whitespace-nowrap shrink-0">
            Atabak tv
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {usbNeedsPermission && (
            <button
              ref={(el) => {
                topRefs.current[3] = el;
              }}
              type="button"
              onClick={onRequestUsbPermission}
              onFocus={() => {
                setFocusedZone('top');
                setFocusedIndex(3);
              }}
              className={`liquid-glass-btn px-3 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                focusedZone === 'top' && focusedIndex === 3 ? 'liquid-glass-btn-focused' : ''
              }`}
            >
              <HardDrive className="w-3 h-3 relative z-10" />
              <span className="relative z-10">
                {lang === 'fa' ? 'اتصال مجدد هارد USB' : 'Reconnect USB'}
              </span>
            </button>
          )}

          {!user && (
            <button
              ref={(el) => {
                topRefs.current[2] = el;
              }}
              type="button"
              onClick={onSignIn}
              onFocus={() => {
                setFocusedZone('top');
                setFocusedIndex(2);
              }}
              className={`liquid-glass-btn px-3 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                focusedZone === 'top' && focusedIndex === 2 ? 'liquid-glass-btn-focused' : ''
              }`}
            >
              <Cloud className="w-3 h-3 relative z-10" />
              <span className="relative z-10">
                {lang === 'fa' ? 'همگام‌سازی ابری' : 'Cloud Sync'}
              </span>
            </button>
          )}

          <button
            ref={(el) => {
              topRefs.current[0] = el;
            }}
            type="button"
            onClick={onStartScreensaver}
            onFocus={() => {
              setFocusedZone('top');
              setFocusedIndex(0);
            }}
            className={`liquid-glass-btn px-3 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              focusedZone === 'top' && focusedIndex === 0 ? 'liquid-glass-btn-focused' : ''
            }`}
          >
            <MonitorPlay className="w-3 h-3 relative z-10" />
            <span className="relative z-10">
              {lang === 'fa' ? 'اسکرین‌سیور' : 'Screensaver'}
            </span>
          </button>

          <button
            ref={(el) => {
              topRefs.current[1] = el;
            }}
            type="button"
            onClick={onOpenControlPanel}
            onFocus={() => {
              setFocusedZone('top');
              setFocusedIndex(1);
            }}
            className={`liquid-glass-btn liquid-glass-btn-primary px-3.5 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              focusedZone === 'top' && focusedIndex === 1 ? 'liquid-glass-btn-focused' : ''
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 relative z-10" />
            <span className="relative z-10">
              {lang === 'fa' ? 'کنترل پنل ابری' : 'Control Panel'}
            </span>
          </button>
        </div>
      </header>

      {/* Auto-Update OTA Notification Banner */}
      {otaPendingVersion && (
        <div className="relative z-20 mx-6 lg:mx-10 mb-1.5 px-3.5 py-2 rounded-xl bg-black/45 backdrop-blur-2xl border border-white/25 flex items-center justify-between gap-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_28px_rgba(0,0,0,0.32)]">
          <div className="flex items-center gap-2 text-[11px] text-zinc-100">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: profile.themeAccent }} />
            <span>
              {lang === 'fa'
                ? `نسخه جدید (${otaPendingVersion}) در AI Studio منتشر شد — آماده به‌روزرسانی خودکار`
                : `New release (${otaPendingVersion}) published in AI Studio`}
            </span>
          </div>
          <button
            type="button"
            onClick={onApplyOtaUpdate}
            className="liquid-glass-btn liquid-glass-btn-primary px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0"
          >
            <span className="relative z-10">
              {lang === 'fa' ? 'به‌روزرسانی فوری' : 'Reload Now'}
            </span>
          </button>
        </div>
      )}

      {/* Customizable 12-Column × 4-Row Widget Canvas (open breathing canvas when all widgets are off) */}
      <main className="relative z-10 flex-1 px-6 lg:px-10 py-2 flex items-center">
        {hasAnyWidget && (
          <div
            className="w-full grid grid-cols-1 md:grid-cols-12 gap-3 lg:gap-3.5"
            style={{ gridAutoRows: 'minmax(76px, auto)' }}
          >
          {profile.widgets.clock.enabled && (
            <div
              className="col-span-1"
              style={{
                gridColumn: `span ${Math.min(12, Math.max(2, profile.widgets.clock.colSpan))} / span ${Math.min(12, Math.max(2, profile.widgets.clock.colSpan))}`,
                gridColumnStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.clock.col
                    : undefined,
                gridRowStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.clock.row
                    : undefined,
                gridRowEnd: `span ${profile.widgets.clock.rowSpan}`,
              }}
            >
              <ClockWidget
                now={now}
                config={profile.widgets.clock}
                lang={lang}
                accent={profile.themeAccent}
              />
            </div>
          )}

          {profile.widgets.weather.enabled && (
            <div
              className="col-span-1"
              style={{
                gridColumn: `span ${Math.min(12, Math.max(2, profile.widgets.weather.colSpan))} / span ${Math.min(12, Math.max(2, profile.widgets.weather.colSpan))}`,
                gridColumnStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.weather.col
                    : undefined,
                gridRowStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.weather.row
                    : undefined,
                gridRowEnd: `span ${profile.widgets.weather.rowSpan}`,
              }}
            >
              <WeatherWidget
                weather={weather}
                weatherLoading={weatherLoading}
                cityFallback={profile.weatherCity}
                config={profile.widgets.weather}
                lang={lang}
                accent={profile.themeAccent}
              />
            </div>
          )}

          {profile.widgets.calendar.enabled && (
            <div
              className="col-span-1"
              style={{
                gridColumn: `span ${Math.min(12, Math.max(2, profile.widgets.calendar.colSpan))} / span ${Math.min(12, Math.max(2, profile.widgets.calendar.colSpan))}`,
                gridColumnStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.calendar.col
                    : undefined,
                gridRowStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.calendar.row
                    : undefined,
                gridRowEnd: `span ${profile.widgets.calendar.rowSpan}`,
              }}
            >
              <CalendarWidget
                now={now}
                config={profile.widgets.calendar}
                lang={lang}
                accent={profile.themeAccent}
              />
            </div>
          )}

          {profile.widgets.note.enabled && (
            <div
              className="col-span-1"
              style={{
                gridColumn: `span ${Math.min(12, Math.max(2, profile.widgets.note.colSpan))} / span ${Math.min(12, Math.max(2, profile.widgets.note.colSpan))}`,
                gridColumnStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.note.col
                    : undefined,
                gridRowStart:
                  typeof window !== 'undefined' && window.innerWidth >= 768
                    ? profile.widgets.note.row
                    : undefined,
                gridRowEnd: `span ${profile.widgets.note.rowSpan}`,
              }}
            >
              <NoteWidget
                noteText={profile.noteText}
                lang={lang}
                accent={profile.themeAccent}
              />
            </div>
          )}
          </div>
        )}
      </main>

      {/* Bottom Minimal Nameless Liquid Glass App Icons Dock */}
      <footer className="relative z-10 px-6 lg:px-10 pb-6 pt-1">
        {launchToast && (
          <div className="mb-3 inline-block px-3.5 py-1.5 rounded-xl bg-black/55 backdrop-blur-xl border border-white/15 text-[11px] text-zinc-200">
            {launchToast}
          </div>
        )}

        <div className="flex items-center gap-3.5 sm:gap-4 overflow-x-auto pb-3 pt-3 px-1">
          {sortedApps.map((app, idx) => {
            const isFocused = focusedZone === 'dock' && focusedIndex === idx;
            const iconSrc = app.customIconUrl || (app.iconDataUrl && !app.iconKey ? app.iconDataUrl : app.customIconUrl) || app.iconDataUrl;
            const useCustomImage = Boolean(app.customIconUrl);
            const useNativeAndroidIcon = !useCustomImage && Boolean(app.iconDataUrl) && app.ownerId === 'device';
            return (
              <button
                key={app.id}
                ref={(el) => {
                  appRefs.current[idx] = el;
                }}
                type="button"
                aria-label={app.title}
                title={app.title}
                onClick={() => handleLaunchApp(app)}
                onMouseEnter={() => {
                  setFocusedZone('dock');
                  setFocusedIndex(idx);
                }}
                onFocus={() => {
                  setFocusedZone('dock');
                  setFocusedIndex(idx);
                }}
                className="group relative flex flex-col items-center justify-center bg-transparent border-0 shrink-0 focus:outline-none"
              >
                <div
                  className={`liquid-glass-icon w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center ${
                    isFocused ? 'liquid-glass-icon-focused' : 'opacity-90'
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
                    {useCustomImage ? (
                      <img
                        src={app.customIconUrl}
                        alt={app.title}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 sm:w-6 sm:h-6 object-contain"
                      />
                    ) : useNativeAndroidIcon && iconSrc ? (
                      <img
                        src={iconSrc}
                        alt={app.title}
                        className="w-5 h-5 sm:w-6 sm:h-6 object-contain"
                      />
                    ) : (
                      <AppIconGlyph
                        iconKey={app.iconKey}
                        className="w-5 h-5 sm:w-[21px] sm:h-[21px]"
                        color={app.accentColor || '#FFFFFF'}
                      />
                    )}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-[2px] rounded-full transition-all duration-200 ${
                    isFocused ? 'w-4 opacity-100 shadow-[0_0_8px_rgba(255,255,255,0.75)]' : 'w-0 opacity-0'
                  }`}
                  style={{ backgroundColor: profile.themeAccent }}
                />
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
