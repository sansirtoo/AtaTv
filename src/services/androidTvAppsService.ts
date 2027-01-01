import { TvAppShortcut } from '../types/launcher';

interface RawBridgeApp {
  title?: string;
  packageName?: string;
  iconDataUrl?: string;
  isLeanback?: boolean;
}

export function isAndroidTvBridgeAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.SolisTVBridge?.getInstalledApps === 'function'
  );
}

export function detectInstalledAndroidTvApps(): TvAppShortcut[] {
  if (!isAndroidTvBridgeAvailable()) {
    return [];
  }
  try {
    const raw = window.SolisTVBridge?.getInstalledApps?.();
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RawBridgeApp[];
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const apps: TvAppShortcut[] = [];

    parsed.forEach((item, index) => {
      const pkg = String(item.packageName || '').trim();
      const title = String(item.title || pkg).trim();
      if (!pkg || seen.has(pkg)) return;
      seen.add(pkg);

      apps.push({
        id: `tv_pkg_${pkg}`,
        ownerId: 'device',
        title,
        packageName: pkg,
        launchUrl: '',
        iconKey: 'tv',
        accentColor: '#E5B869',
        order: index + 1,
        iconDataUrl: item.iconDataUrl || undefined,
        isAutoDetected: true,
      });
    });

    return apps;
  } catch (err) {
    console.error('Failed to parse installed Android TV apps:', err);
    return [];
  }
}
