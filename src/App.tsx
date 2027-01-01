import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ControlPanelView } from './components/ControlPanelView';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  ScreensaverOverlay,
  ScreensaverSlide,
} from './components/ScreensaverOverlay';
import { TvLauncherView } from './components/TvLauncherView';
import {
  DEFAULT_APPS,
  DEFAULT_PROFILE,
  GALLERY_WALLPAPERS,
} from './data/presets';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  detectInstalledAndroidTvApps,
  isAndroidTvBridgeAvailable,
} from './services/androidTvAppsService';
import {
  clearSavedDirectoryHandle,
  pickAndScanUsbFolder,
  restoreSavedUsbFolder,
  scanFileListInput,
} from './services/usbMediaService';
import { fetchLiveWeather } from './services/weatherService';
import {
  CloudMediaItem,
  LauncherProfile,
  LocalUsbMediaItem,
  TvAppShortcut,
  VersionInfo,
  WeatherData,
  WidgetsMap,
} from './types/launcher';

const LOCAL_PROFILE_KEY = 'atabak_tv_local_profile_v3';
const LOCAL_APPS_KEY = 'atabak_tv_local_apps_v2';
const LOCAL_MEDIA_KEY = 'solis_tv_local_cloud_media_v1';

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function LauncherAppShell() {
  const [viewMode, setViewMode] = useState<'tv' | 'control'>(() =>
    window.location.hash === '#control' ? 'control' : 'tv'
  );
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncSaving, setSyncSaving] = useState(false);

  const [profile, setProfile] = useState<LauncherProfile>(() =>
    loadLocal(LOCAL_PROFILE_KEY, DEFAULT_PROFILE)
  );
  const [apps, setApps] = useState<TvAppShortcut[]>(() =>
    loadLocal(LOCAL_APPS_KEY, DEFAULT_APPS)
  );
  const [cloudMedia, setCloudMedia] = useState<CloudMediaItem[]>(() =>
    loadLocal(LOCAL_MEDIA_KEY, [])
  );

  // Local USB Hard Drive Media state
  const [localUsbMedia, setLocalUsbMedia] = useState<LocalUsbMediaItem[]>([]);
  const [usbFolderName, setUsbFolderName] = useState<string | null>(null);
  const [usbNeedsPermission, setUsbNeedsPermission] = useState(false);

  // Auto-detected Android TV installed apps
  const [isNativeTvBridge, setIsNativeTvBridge] = useState(false);
  const [detectedApps, setDetectedApps] = useState<TvAppShortcut[]>([]);

  const rescanTvApps = useCallback(() => {
    const active = isAndroidTvBridgeAvailable();
    setIsNativeTvBridge(active);
    if (active) {
      setDetectedApps(detectInstalledAndroidTvApps());
    }
  }, []);

  useEffect(() => {
    rescanTvApps();
  }, [rescanTvApps]);

  // Live Weather state
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Screensaver state
  const [screensaverActive, setScreensaverActive] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  // Auto-Update OTA state
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [initialBuildId, setInitialBuildId] = useState<string | null>(null);
  const [otaPendingVersion, setOtaPendingVersion] = useState<string | null>(null);

  const seededUidRef = useRef<string | null>(null);

  // Sync URL hash for mode
  useEffect(() => {
    window.location.hash = viewMode === 'control' ? 'control' : '';
  }, [viewMode]);

  // Sync HTML dir/lang dynamically
  useEffect(() => {
    document.documentElement.lang = profile.language;
    document.documentElement.dir = profile.language === 'fa' ? 'rtl' : 'ltr';
  }, [profile.language]);

  // Persist local cache whenever offline/signed-out
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
        localStorage.setItem(LOCAL_APPS_KEY, JSON.stringify(apps));
        localStorage.setItem(LOCAL_MEDIA_KEY, JSON.stringify(cloudMedia));
      } catch {
        // ignore quota
      }
    }
  }, [user, profile, apps, cloudMedia]);

  // Firebase Auth Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Real-time Firestore sync when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const profileDocId = uid;
    const profilePath = `launcherProfiles/${profileDocId}`;

    const ensureInitialProfileAndApps = async () => {
      if (seededUidRef.current === uid) return;
      seededUidRef.current = uid;
      try {
        const q = query(
          collection(db, 'launcherProfiles'),
          where('ownerId', '==', uid),
          limit(1)
        );
        const snap = await getDocs(q);
        if (snap.empty) {
          await setDoc(doc(db, 'launcherProfiles', profileDocId), {
            ownerId: uid,
            name: profile.name,
            language: profile.language,
            themeAccent: profile.themeAccent,
            wallpaperId: profile.wallpaperId,
            customWallpaperUrl: profile.customWallpaperUrl,
            wallpaperSource: profile.wallpaperSource,
            screensaverIdleSec: profile.screensaverIdleSec,
            screensaverTransitionSec: profile.screensaverTransitionSec,
            screensaverSource: profile.screensaverSource,
            screensaverShowClock: profile.screensaverShowClock,
            weatherCity: profile.weatherCity,
            weatherLat: profile.weatherLat,
            weatherLon: profile.weatherLon,
            autoUpdateEnabled: profile.autoUpdateEnabled,
            autoUpdateIntervalSec: profile.autoUpdateIntervalSec,
            noteText: profile.noteText,
            widgets: profile.widgets,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Seed default TV shortcuts once for new user
          for (const appItem of DEFAULT_APPS) {
            await setDoc(
              doc(db, 'launcherProfiles', profileDocId, 'apps', appItem.id),
              {
                ownerId: uid,
                title: appItem.title,
                packageName: appItem.packageName,
                launchUrl: appItem.launchUrl,
                iconKey: appItem.iconKey,
                accentColor: appItem.accentColor,
                order: appItem.order,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }
            );
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, profilePath);
      }
    };

    ensureInitialProfileAndApps();

    const unsubProfile = onSnapshot(
      doc(db, 'launcherProfiles', profileDocId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setProfile({
          id: snap.id,
          ownerId: String(data.ownerId || uid),
          name: String(data.name || DEFAULT_PROFILE.name),
          language: data.language === 'en' ? 'en' : 'fa',
          themeAccent: String(data.themeAccent || DEFAULT_PROFILE.themeAccent),
          wallpaperId: String(data.wallpaperId || DEFAULT_PROFILE.wallpaperId),
          customWallpaperUrl: String(data.customWallpaperUrl || ''),
          wallpaperSource: (data.wallpaperSource || 'gallery') as LauncherProfile['wallpaperSource'],
          screensaverIdleSec: Number(data.screensaverIdleSec ?? 120),
          screensaverTransitionSec: Number(data.screensaverTransitionSec ?? 18),
          screensaverSource: (data.screensaverSource || 'mixed') as LauncherProfile['screensaverSource'],
          screensaverShowClock: Boolean(data.screensaverShowClock ?? true),
          weatherCity: String(data.weatherCity || 'تهران'),
          weatherLat: Number(data.weatherLat ?? 35.6892),
          weatherLon: Number(data.weatherLon ?? 51.389),
          autoUpdateEnabled: Boolean(data.autoUpdateEnabled ?? true),
          autoUpdateIntervalSec: Number(data.autoUpdateIntervalSec ?? 60),
          noteText: String(data.noteText ?? ''),
          widgets: (data.widgets || DEFAULT_PROFILE.widgets) as WidgetsMap,
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, profilePath)
    );

    const appsPath = `launcherProfiles/${profileDocId}/apps`;
    const appsQuery = query(
      collection(db, appsPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubApps = onSnapshot(
      appsQuery,
      (snap) => {
        const list: TvAppShortcut[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            title: String(data.title || ''),
            packageName: String(data.packageName || ''),
            launchUrl: String(data.launchUrl || ''),
            iconKey: String(data.iconKey || 'tv'),
            accentColor: String(data.accentColor || '#E5B869'),
            customIconUrl: data.customIconUrl ? String(data.customIconUrl) : '',
            order: Number(data.order ?? 0),
          };
        });
        setApps(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, appsPath)
    );

    const mediaPath = `launcherProfiles/${profileDocId}/mediaItems`;
    const mediaQuery = query(
      collection(db, mediaPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubMedia = onSnapshot(
      mediaQuery,
      (snap) => {
        const list: CloudMediaItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            title: String(data.title || ''),
            url: String(data.url || ''),
            mediaType: data.mediaType === 'video' ? 'video' : 'image',
            usage: (data.usage || 'both') as CloudMediaItem['usage'],
            resolutionLabel: String(data.resolutionLabel || ''),
          };
        });
        setCloudMedia(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, mediaPath)
    );

    return () => {
      unsubProfile();
      unsubApps();
      unsubMedia();
    };
  }, [authReady, user]);

  // Restore saved USB directory handle on boot
  useEffect(() => {
    restoreSavedUsbFolder(false).then((res) => {
      if (!res) return;
      setUsbFolderName(res.folderName);
      setUsbNeedsPermission(res.needsPermissionPrompt);
      if (!res.needsPermissionPrompt) {
        setLocalUsbMedia(res.items);
      }
    });
  }, []);

  // Fetch live weather whenever city coordinates change
  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    fetchLiveWeather(profile.weatherCity, profile.weatherLat, profile.weatherLon)
      .then((data) => {
        if (active) setWeather(data);
      })
      .catch(() => {
        // graceful silent fallback to cached or empty
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });

    const refresh = setInterval(() => {
      fetchLiveWeather(profile.weatherCity, profile.weatherLat, profile.weatherLon)
        .then((data) => {
          if (active) setWeather(data);
        })
        .catch(() => {});
    }, 15 * 60 * 1000);

    return () => {
      active = false;
      clearInterval(refresh);
    };
  }, [profile.weatherCity, profile.weatherLat, profile.weatherLon]);

  // Auto-Update OTA version check (supports static GitHub Pages ./version.json and Express /api/version)
  const checkOtaVersion = useCallback(async () => {
    const endpoints = ['./version.json', '/api/version'];
    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, { cache: 'no-store' });
        if (!res.ok) continue;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) continue;
        const info = (await res.json()) as VersionInfo;
        if (!info?.buildId) continue;
        setVersionInfo(info);
        setInitialBuildId((prev) => {
          if (!prev) return info.buildId;
          if (prev !== info.buildId) {
            setOtaPendingVersion(info.buildId);
          }
          return prev;
        });
        return;
      } catch {
        // try next endpoint silently while offline
      }
    }
  }, []);

  useEffect(() => {
    checkOtaVersion();
    if (!profile.autoUpdateEnabled) return;
    const ms = Math.max(30, profile.autoUpdateIntervalSec) * 1000;
    const id = setInterval(checkOtaVersion, ms);
    return () => clearInterval(id);
  }, [profile.autoUpdateEnabled, profile.autoUpdateIntervalSec, checkOtaVersion]);

  // Screensaver Idle Timer (only in TV mode)
  useEffect(() => {
    if (viewMode !== 'tv' || screensaverActive) return;

    const resetIdle = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        setScreensaverActive(true);
      }, Math.max(15, profile.screensaverIdleSec) * 1000);
    };

    resetIdle();
    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetIdle));
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, [viewMode, screensaverActive, profile.screensaverIdleSec]);

  // Profile Mutations (Firestore + Optimistic local state)
  const handleUpdateProfile = async (patch: Partial<LauncherProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
    if (!user) return;
    const path = `launcherProfiles/${user.uid}`;
    setSyncSaving(true);
    try {
      await updateDoc(doc(db, path), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  const handleUpdateWidgets = async (widgets: WidgetsMap, noteText?: string) => {
    setProfile((prev) => ({
      ...prev,
      widgets,
      ...(noteText !== undefined ? { noteText } : {}),
    }));
    if (!user) return;
    const path = `launcherProfiles/${user.uid}`;
    setSyncSaving(true);
    try {
      await updateDoc(doc(db, path), {
        widgets,
        ...(noteText !== undefined ? { noteText } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  const handleAddApp = async (newApp: Omit<TvAppShortcut, 'id' | 'ownerId'>) => {
    if (!user) {
      setApps((prev) => [
        ...prev,
        { ...newApp, id: `local_${Date.now()}`, ownerId: 'local' },
      ]);
      return;
    }
    const path = `launcherProfiles/${user.uid}/apps`;
    setSyncSaving(true);
    try {
      await addDoc(collection(db, path), {
        ...newApp,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  const handleUpdateApp = async (
    appId: string,
    patch: Partial<Omit<TvAppShortcut, 'id' | 'ownerId'>>
  ) => {
    setApps((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, ...patch } : a))
    );
    if (!user) return;
    const path = `launcherProfiles/${user.uid}/apps/${appId}`;
    setSyncSaving(true);
    try {
      await updateDoc(doc(db, path), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  const handleSetAllAppsColor = async (color: string) => {
    setApps((prev) => prev.map((a) => ({ ...a, accentColor: color })));
    if (!user) return;
    setSyncSaving(true);
    try {
      await Promise.all(
        apps.map((a) =>
          updateDoc(doc(db, `launcherProfiles/${user.uid}/apps/${a.id}`), {
            accentColor: color,
            updatedAt: serverTimestamp(),
          })
        )
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `launcherProfiles/${user.uid}/apps`
      );
    } finally {
      setSyncSaving(false);
    }
  };

  const handleDeleteApp = async (appId: string) => {
    if (!user) {
      setApps((prev) => prev.filter((a) => a.id !== appId));
      return;
    }
    const path = `launcherProfiles/${user.uid}/apps/${appId}`;
    setSyncSaving(true);
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  const handleAddCloudMedia = async (
    item: Omit<CloudMediaItem, 'id' | 'ownerId'>
  ) => {
    if (!user) {
      setCloudMedia((prev) => [
        ...prev,
        { ...item, id: `local_m_${Date.now()}`, ownerId: 'local' },
      ]);
      return;
    }
    const path = `launcherProfiles/${user.uid}/mediaItems`;
    setSyncSaving(true);
    try {
      await addDoc(collection(db, path), {
        ...item,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  const handleDeleteCloudMedia = async (mediaId: string) => {
    if (!user) {
      setCloudMedia((prev) => prev.filter((m) => m.id !== mediaId));
      return;
    }
    const path = `launcherProfiles/${user.uid}/mediaItems/${mediaId}`;
    setSyncSaving(true);
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setSyncSaving(false);
    }
  };

  // USB Drive handlers
  const handlePickUsbFolder = async () => {
    try {
      const res = await pickAndScanUsbFolder();
      if (!res) return;
      setUsbFolderName(res.folderName);
      setLocalUsbMedia(res.items);
      setUsbNeedsPermission(false);
    } catch {
      // user cancelled picker
    }
  };

  const handleRequestUsbPermission = async () => {
    const res = await restoreSavedUsbFolder(true);
    if (!res) return;
    setUsbFolderName(res.folderName);
    setUsbNeedsPermission(res.needsPermissionPrompt);
    if (!res.needsPermissionPrompt) {
      setLocalUsbMedia(res.items);
    }
  };

  const handlePickUsbFallbackFiles = async (files: FileList) => {
    const items = await scanFileListInput(files);
    setUsbFolderName(
      profile.language === 'fa' ? 'پوشه انتخاب‌شده' : 'Selected Drive Folder'
    );
    setLocalUsbMedia(items);
    setUsbNeedsPermission(false);
  };

  const handleDisconnectUsb = async () => {
    await clearSavedDirectoryHandle();
    setUsbFolderName(null);
    setLocalUsbMedia([]);
    setUsbNeedsPermission(false);
  };

  // Assemble Screensaver Slides from selected source
  const screensaverSlides = useMemo<ScreensaverSlide[]>(() => {
    const usbSlides: ScreensaverSlide[] = localUsbMedia.map((m) => ({
      id: m.id,
      title: m.name,
      url: m.objectUrl,
      mediaType: m.mediaType,
      sourceLabel: usbFolderName || 'USB Drive',
    }));

    const cloudSlides: ScreensaverSlide[] = cloudMedia
      .filter((m) => m.usage === 'screensaver' || m.usage === 'both')
      .map((m) => ({
        id: m.id,
        title: m.title,
        url: m.url,
        mediaType: m.mediaType,
        sourceLabel: m.resolutionLabel || 'Cloud 4K',
      }));

    const gallerySlides: ScreensaverSlide[] = GALLERY_WALLPAPERS.map((g) => ({
      id: g.id,
      title: profile.language === 'fa' ? g.titleFa : g.titleEn,
      url: g.url,
      mediaType: 'image',
      sourceLabel: g.resolution,
    }));

    if (profile.screensaverSource === 'local_usb') {
      return usbSlides.length > 0 ? usbSlides : gallerySlides;
    }
    if (profile.screensaverSource === 'gallery') {
      return gallerySlides;
    }
    return [...usbSlides, ...cloudSlides, ...gallerySlides];
  }, [
    localUsbMedia,
    usbFolderName,
    cloudMedia,
    profile.screensaverSource,
    profile.language,
  ]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in failed:', err);
    }
  };

  return (
    <>
      {viewMode === 'tv' ? (
        <TvLauncherView
          profile={profile}
          apps={apps}
          detectedApps={detectedApps}
          isNativeTvBridge={isNativeTvBridge}
          cloudMedia={cloudMedia}
          localUsbMedia={localUsbMedia}
          usbFolderName={usbFolderName}
          usbNeedsPermission={usbNeedsPermission}
          onRequestUsbPermission={handleRequestUsbPermission}
          weather={weather}
          weatherLoading={weatherLoading}
          user={user}
          onSignIn={handleSignIn}
          onOpenControlPanel={() => setViewMode('control')}
          onStartScreensaver={() => setScreensaverActive(true)}
          otaPendingVersion={otaPendingVersion}
          onApplyOtaUpdate={() => window.location.reload()}
        />
      ) : (
        <ControlPanelView
          profile={profile}
          apps={apps}
          detectedApps={detectedApps}
          isNativeTvBridge={isNativeTvBridge}
          onRescanTvApps={rescanTvApps}
          cloudMedia={cloudMedia}
          localUsbMedia={localUsbMedia}
          usbFolderName={usbFolderName}
          user={user}
          authReady={authReady}
          syncSaving={syncSaving}
          versionInfo={versionInfo}
          otaPendingVersion={otaPendingVersion}
          onCheckOtaNow={checkOtaVersion}
          onApplyOtaUpdate={() => window.location.reload()}
          onSignIn={handleSignIn}
          onSignOut={() => signOutUser()}
          onUpdateProfile={handleUpdateProfile}
          onUpdateWidgets={handleUpdateWidgets}
          onAddApp={handleAddApp}
          onUpdateApp={handleUpdateApp}
          onSetAllAppsColor={handleSetAllAppsColor}
          onDeleteApp={handleDeleteApp}
          onAddCloudMedia={handleAddCloudMedia}
          onDeleteCloudMedia={handleDeleteCloudMedia}
          onPickUsbFolder={handlePickUsbFolder}
          onPickUsbFallbackFiles={handlePickUsbFallbackFiles}
          onDisconnectUsb={handleDisconnectUsb}
          onBackToTv={() => setViewMode('tv')}
          onStartScreensaver={() => setScreensaverActive(true)}
        />
      )}

      {screensaverActive && (
        <ScreensaverOverlay
          slides={screensaverSlides}
          transitionSec={profile.screensaverTransitionSec}
          showClock={profile.screensaverShowClock}
          lang={profile.language}
          weather={weather}
          onExit={() => setScreensaverActive(false)}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LauncherAppShell />
    </ErrorBoundary>
  );
}
