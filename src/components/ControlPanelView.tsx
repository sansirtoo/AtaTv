import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  LogIn,
  LogOut,
  MonitorPlay,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  getAndroidBuildGradleTemplate,
  getAndroidManifestTemplate,
  getMainActivityTemplate,
} from '../data/androidWrapperTemplates';
import {
  ACCENT_SWATCHES,
  GALLERY_WALLPAPERS,
  LAYOUT_PRESETS,
  PRESET_CITIES,
} from '../data/presets';
import { formatBytes, isDirectoryPickerSupported } from '../services/usbMediaService';
import { searchWeatherCities } from '../services/weatherService';
import {
  CitySearchResult,
  CloudMediaItem,
  LauncherProfile,
  LocalUsbMediaItem,
  TvAppShortcut,
  VersionInfo,
  WidgetId,
  WidgetsMap,
} from '../types/launcher';
import { APP_ICON_KEYS, AppIconGlyph } from './AppIconGlyph';

type ControlTab = 'widgets' | 'media' | 'apps' | 'ota';

const ICON_COLOR_SWATCHES = [
  '#FFFFFF',
  '#E2E8F0',
  '#E5B869',
  '#38BDF8',
  '#34D399',
  '#FB7185',
  '#A855F7',
];

const WIDGET_LABELS: Record<WidgetId, { fa: string; en: string }> = {
  clock: { fa: 'ویجت ساعت', en: 'Clock Widget' },
  calendar: { fa: 'ویجت تقویم شمسی و میلادی', en: 'Calendar Widget' },
  weather: { fa: 'ویجت آب و هوا', en: 'Weather Widget' },
  note: { fa: 'ویجت یادداشت و پیام', en: 'Ambient Note' },
};

const WIDGET_VARIANTS: Record<WidgetId, Array<{ id: string; labelFa: string; labelEn: string }>> = {
  clock: [
    { id: 'editorial', labelFa: 'مدرن مینیمال', labelEn: 'Editorial' },
    { id: 'analog', labelFa: 'آنالوگ لوکس', labelEn: 'Minimal Analog' },
    { id: 'split', labelFa: 'دیجیتال دو بخشی', labelEn: 'Split Mono' },
  ],
  calendar: [
    { id: 'month', labelFa: 'نمای ماهانه کامل', labelEn: 'Full Month' },
    { id: 'day', labelFa: 'کارت روزانه جمع‌وجور', labelEn: 'Compact Day' },
  ],
  weather: [
    { id: 'forecast', labelFa: 'وضعیت فعلی + پیش‌بینی ۳ روزه', labelEn: '3-Day Forecast' },
    { id: 'compact', labelFa: 'خلاصه مینیمال', labelEn: 'Compact' },
  ],
  note: [{ id: 'minimal', labelFa: 'خط باریک کناری', labelEn: 'Minimal Line' }],
};

export const ControlPanelView: React.FC<{
  profile: LauncherProfile;
  apps: TvAppShortcut[];
  detectedApps: TvAppShortcut[];
  isNativeTvBridge: boolean;
  onRescanTvApps: () => void;
  cloudMedia: CloudMediaItem[];
  localUsbMedia: LocalUsbMediaItem[];
  usbFolderName: string | null;
  user: User | null;
  authReady: boolean;
  syncSaving: boolean;
  versionInfo: VersionInfo | null;
  otaPendingVersion: string | null;
  onCheckOtaNow: () => Promise<void>;
  onApplyOtaUpdate: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateProfile: (patch: Partial<LauncherProfile>) => void;
  onUpdateWidgets: (widgets: WidgetsMap, noteText?: string) => void;
  onAddApp: (app: Omit<TvAppShortcut, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateApp: (
    appId: string,
    patch: Partial<Omit<TvAppShortcut, 'id' | 'ownerId'>>
  ) => Promise<void>;
  onSetAllAppsColor: (color: string) => Promise<void>;
  onDeleteApp: (appId: string) => Promise<void>;
  onAddCloudMedia: (item: Omit<CloudMediaItem, 'id' | 'ownerId'>) => Promise<void>;
  onDeleteCloudMedia: (mediaId: string) => Promise<void>;
  onPickUsbFolder: () => Promise<void>;
  onPickUsbFallbackFiles: (files: FileList) => Promise<void>;
  onDisconnectUsb: () => void;
  onBackToTv: () => void;
  onStartScreensaver: () => void;
}> = ({
  profile,
  apps,
  detectedApps,
  isNativeTvBridge,
  onRescanTvApps,
  cloudMedia,
  localUsbMedia,
  usbFolderName,
  user,
  syncSaving,
  versionInfo,
  otaPendingVersion,
  onCheckOtaNow,
  onApplyOtaUpdate,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onUpdateWidgets,
  onAddApp,
  onUpdateApp,
  onSetAllAppsColor,
  onDeleteApp,
  onAddCloudMedia,
  onDeleteCloudMedia,
  onPickUsbFolder,
  onPickUsbFallbackFiles,
  onDisconnectUsb,
  onBackToTv,
  onStartScreensaver,
}) => {
  const [activeTab, setActiveTab] = useState<ControlTab>('widgets');
  const [selectedWidget, setSelectedWidget] = useState<WidgetId>('clock');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);

  // New Cloud Media Form
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [mediaUsage, setMediaUsage] = useState<'wallpaper' | 'screensaver' | 'both'>('both');
  const [mediaRes, setMediaRes] = useState('3840 × 2160');

  // New TV App Form & Icon Customization
  const [appTitle, setAppTitle] = useState('');
  const [appPackage, setAppPackage] = useState('');
  const [appUrl, setAppUrl] = useState('');
  const [appIcon, setAppIcon] = useState('tv');
  const [appAccent, setAppAccent] = useState('#FFFFFF');
  const [appCustomIconUrl, setAppCustomIconUrl] = useState('');
  const [editingAppId, setEditingAppId] = useState<string | null>(null);

  // Copy feedback & Android Studio wrapper builder
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkingOta, setCheckingOta] = useState(false);
  const [wrapperUrlOverride, setWrapperUrlOverride] = useState('');
  const [wrapperPackageId, setWrapperPackageId] = useState('com.atabaktv.launcher');
  const [launchAsHome, setLaunchAsHome] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lang = profile.language;

  const livePublishedUrl = useMemo(() => {
    if (versionInfo?.appUrl && !versionInfo.appUrl.includes('MY_APP_URL')) {
      return versionInfo.appUrl;
    }
    return typeof window !== 'undefined' ? window.location.origin : '';
  }, [versionInfo]);

  const effectiveWrapperUrl = wrapperUrlOverride.trim() || livePublishedUrl;

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    setSearchingCity(true);
    try {
      const results = await searchWeatherCities(cityQuery, lang);
      setCityResults(results);
    } finally {
      setSearchingCity(false);
    }
  };

  const currentWidgetCfg = profile.widgets[selectedWidget];

  const updateSelectedWidget = (patch: Partial<typeof currentWidgetCfg>) => {
    const nextWidgets: WidgetsMap = {
      ...profile.widgets,
      [selectedWidget]: {
        ...currentWidgetCfg,
        ...patch,
      },
    };
    onUpdateWidgets(nextWidgets);
  };

  const handleCreateMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaTitle.trim() || !mediaUrl.trim()) return;
    await onAddCloudMedia({
      title: mediaTitle.trim().slice(0, 80),
      url: mediaUrl.trim().slice(0, 1000),
      mediaType,
      usage: mediaUsage,
      resolutionLabel: mediaRes.trim().slice(0, 30),
    });
    setMediaTitle('');
    setMediaUrl('');
  };

  const handleCreateApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appTitle.trim()) return;
    await onAddApp({
      title: appTitle.trim().slice(0, 40),
      packageName: appPackage.trim().slice(0, 120),
      launchUrl: appUrl.trim().slice(0, 500),
      iconKey: appIcon,
      accentColor: appAccent,
      customIconUrl: appCustomIconUrl.trim().slice(0, 1000),
      order: apps.length + 1,
    });
    setAppTitle('');
    setAppPackage('');
    setAppUrl('');
    setAppCustomIconUrl('');
  };

  const handleCustomizeDetectedApp = async (detApp: TvAppShortcut) => {
    const existing = apps.find(
      (a) => a.packageName && a.packageName === detApp.packageName
    );
    if (existing) {
      setEditingAppId(existing.id);
      return;
    }
    await onAddApp({
      title: detApp.title,
      packageName: detApp.packageName,
      launchUrl: detApp.launchUrl || '',
      iconKey: detApp.iconKey || 'tv',
      accentColor: '#FFFFFF',
      customIconUrl: '',
      order: apps.length + 1,
    });
  };

  const navItems: Array<{
    id: ControlTab;
    labelFa: string;
    labelEn: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'widgets',
      labelFa: 'ویجت‌ها و چیدمان صفحه',
      labelEn: 'Widgets & Layout',
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: 'media',
      labelFa: 'هارد، والپیپر 4K و اسکرین‌سیور',
      labelEn: 'USB Drive & 4K Media',
      icon: <HardDrive className="w-4 h-4" />,
    },
    {
      id: 'apps',
      labelFa: 'اپلیکیشن‌های تلویزیون',
      labelEn: 'TV Apps & Intents',
      icon: <Tv className="w-4 h-4" />,
    },
    {
      id: 'ota',
      labelFa: 'آپدیت خودکار و نصب روی TV',
      labelEn: 'Auto-Update & TV Setup',
      icon: <RefreshCw className="w-4 h-4" />,
    },
  ];

  return (
    <div
      dir={lang === 'fa' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#07080B] text-[#F4F4F5] flex flex-col lg:flex-row"
    >
      {/* Sidebar */}
      <aside className="w-full lg:w-[270px] shrink-0 border-b lg:border-b-0 lg:border-e border-white/[0.08] bg-[#0A0B10] flex flex-col justify-between p-5">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-lg font-medium tracking-[0.06em] font-display text-white whitespace-nowrap shrink-0">
              Atabak tv
            </span>
            <span className="text-xs text-zinc-400">
              {syncSaving
                ? lang === 'fa'
                  ? 'در حال ذخیره...'
                  : 'Saving...'
                : user
                ? lang === 'fa'
                  ? 'همگام با ابر'
                  : 'Cloud Synced'
                : lang === 'fa'
                ? 'حالت محلی'
                : 'Local Mode'}
            </span>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-start ${
                    active
                      ? 'bg-white/[0.09] text-white border border-white/[0.12]'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span style={active ? { color: profile.themeAccent } : undefined}>
                    {item.icon}
                  </span>
                  <span>{lang === 'fa' ? item.labelFa : item.labelEn}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block pt-6 border-t border-white/[0.07] space-y-3">
          {user ? (
            <div className="space-y-2.5">
              <div className="text-xs text-zinc-400 truncate">
                {user.displayName || user.email}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[0.05] inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'خروج از حساب ابری' : 'Sign Out'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full px-3.5 py-2.5 text-xs font-medium rounded-lg text-[#050507] inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              style={{ backgroundColor: profile.themeAccent }}
            >
              <LogIn className="w-3.5 h-3.5" />
              {lang === 'fa' ? 'ورود با گوگل برای کنترل ابری' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb + Language + Primary Actions */}
        <header className="flex flex-wrap items-center justify-between gap-4 px-6 lg:px-10 py-4 border-b border-white/[0.08] bg-[#08090D]">
          <div className="flex items-center gap-2 text-xs text-zinc-400 min-w-0">
            <span className="text-zinc-200 font-medium">
              {lang === 'fa' ? 'کنترل پنل ابری' : 'Cloud Control Panel'}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">
              {lang === 'fa'
                ? navItems.find((n) => n.id === activeTab)?.labelFa
                : navItems.find((n) => n.id === activeTab)?.labelEn}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="lg:hidden px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 whitespace-nowrap shrink-0"
              >
                {lang === 'fa' ? 'اتصال ابری' : 'Sign In'}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onUpdateProfile({ language: lang === 'fa' ? 'en' : 'fa' })
              }
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.05] whitespace-nowrap shrink-0"
            >
              {lang === 'fa' ? 'EN / فارسی' : 'فارسی / EN'}
            </button>
            <button
              type="button"
              onClick={onStartScreensaver}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-200 hover:bg-white/[0.06] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              {lang === 'fa' ? 'تست اسکرین‌سیور' : 'Preview Screensaver'}
            </button>
            <button
              type="button"
              onClick={onBackToTv}
              className="px-4 py-2 text-xs font-medium rounded-lg text-[#050507] inline-flex items-center gap-2 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
              style={{ backgroundColor: profile.themeAccent }}
            >
              <Tv className="w-3.5 h-3.5" />
              {lang === 'fa' ? 'بازگشت به نمای تلویزیون' : 'Open TV Launcher'}
            </button>
          </div>
        </header>

        {/* Cloud sync reminder if signed out */}
        {!user && (
          <div className="mx-6 lg:mx-10 mt-6 px-5 py-3.5 rounded-xl border border-white/10 bg-white/[0.03] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <Cloud className="w-4 h-4 shrink-0" style={{ color: profile.themeAccent }} />
              <span>
                {lang === 'fa'
                  ? 'برای همگام‌سازی خودکار تغییرات بین گوشی/لپ‌تاپ و تلویزیون در لحظه، با حساب گوگل وارد شوید. در حال حاضر تغییرات به‌صورت محلی ذخیره می‌شوند.'
                  : 'Sign in with Google to sync layout, widgets, and settings across devices in real time. Currently saving locally.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-[#050507] whitespace-nowrap shrink-0"
              style={{ backgroundColor: profile.themeAccent }}
            >
              {lang === 'fa' ? 'ورود با گوگل' : 'Sign in with Google'}
            </button>
          </div>
        )}

        <div className="p-6 lg:p-10 space-y-8 max-w-6xl w-full">
          {/* TAB 1: WIDGETS & GRID DESIGNER */}
          {activeTab === 'widgets' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-medium text-white">
                    {lang === 'fa'
                      ? 'چیدمان صفحه اصلی و ویجت‌ها'
                      : 'Home Screen Grid & Widgets'}
                  </h1>
                  <p className="text-sm text-zinc-400 mt-1">
                    {lang === 'fa'
                      ? 'موقعیت، ابعاد و سبک نمایش ساعت، تقویم شمسی، آب و هوا و یادداشت را روی شبکه ۱۲ ستونی تلویزیون بچینید.'
                      : 'Position and style Clock, Calendar, Weather, and Ambient Note on the 12-column TV canvas.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {LAYOUT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdateWidgets(preset.widgets)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 bg-white/[0.03] text-zinc-200 hover:bg-white/[0.08] whitespace-nowrap shrink-0"
                    >
                      {lang === 'fa' ? preset.labelFa : preset.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive 12x4 Visual Canvas Map */}
              <div className="p-5 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-4">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>
                    {lang === 'fa'
                      ? 'پیش‌نمایش شبکه ۱۲×۴ تلویزیون (برای ویرایش روی هر ویجت کلیک کنید)'
                      : '12×4 TV Canvas Preview (click any widget to configure)'}
                  </span>
                  <span className="tabular-nums">12 Columns × 4 Rows</span>
                </div>

                <div
                  className="grid grid-cols-12 gap-2 p-3 rounded-xl border border-white/[0.06] bg-[#050507] min-h-[240px]"
                  style={{ gridTemplateRows: 'repeat(4, minmax(52px, 1fr))' }}
                >
                  {(['clock', 'weather', 'calendar', 'note'] as WidgetId[]).map(
                    (wId) => {
                      const cfg = profile.widgets[wId];
                      if (!cfg.enabled) return null;
                      const isSel = selectedWidget === wId;
                      return (
                        <button
                          key={wId}
                          type="button"
                          onClick={() => setSelectedWidget(wId)}
                          style={{
                            gridColumn: `${cfg.col} / span ${Math.min(
                              13 - cfg.col,
                              cfg.colSpan
                            )}`,
                            gridRow: `${cfg.row} / span ${Math.min(
                              5 - cfg.row,
                              cfg.rowSpan
                            )}`,
                            borderColor: isSel ? profile.themeAccent : undefined,
                          }}
                          className={`rounded-lg border p-3 text-start flex flex-col justify-between transition-all ${
                            isSel
                              ? 'bg-white/[0.11] text-white'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.07]'
                          }`}
                        >
                          <span className="text-xs font-medium truncate">
                            {lang === 'fa'
                              ? WIDGET_LABELS[wId].fa
                              : WIDGET_LABELS[wId].en}
                          </span>
                          <span className="text-[11px] text-zinc-400 tabular-nums" dir="ltr">
                            C{cfg.col}·R{cfg.row} ({cfg.colSpan}×{cfg.rowSpan})
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Widget Selector Tabs */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {(['clock', 'calendar', 'weather', 'note'] as WidgetId[]).map(
                    (wId) => {
                      const active = selectedWidget === wId;
                      const enabled = profile.widgets[wId].enabled;
                      return (
                        <button
                          key={wId}
                          type="button"
                          onClick={() => setSelectedWidget(wId)}
                          className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-white/[0.1] text-white border-white/25'
                              : 'bg-transparent text-zinc-400 border-white/[0.08] hover:text-white'
                          }`}
                        >
                          {lang === 'fa'
                            ? WIDGET_LABELS[wId].fa
                            : WIDGET_LABELS[wId].en}
                          {!enabled ? (lang === 'fa' ? ' (خاموش)' : ' (Off)') : ''}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Selected Widget Inspector + General Profile Settings */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-medium text-white">
                      {lang === 'fa'
                        ? WIDGET_LABELS[selectedWidget].fa
                        : WIDGET_LABELS[selectedWidget].en}
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedWidget({ enabled: !currentWidgetCfg.enabled })
                      }
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        currentWidgetCfg.enabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/[0.05] text-zinc-400 border border-white/10'
                      }`}
                    >
                      {currentWidgetCfg.enabled
                        ? lang === 'fa'
                          ? 'فعال روی صفحه'
                          : 'Enabled'
                        : lang === 'fa'
                        ? 'غیرفعال'
                        : 'Disabled'}
                    </button>
                  </div>

                  {/* Variant Picker */}
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400 block">
                      {lang === 'fa' ? 'مدل نمایش ویجت' : 'Widget Style'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {WIDGET_VARIANTS[selectedWidget].map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => updateSelectedWidget({ variant: v.id })}
                          className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                            currentWidgetCfg.variant === v.id
                              ? 'bg-white/15 border-white/30 text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {lang === 'fa' ? v.labelFa : v.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Coordinates */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        {lang === 'fa' ? 'ستون شروع' : 'Start Col'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={currentWidgetCfg.col}
                        onChange={(e) =>
                          updateSelectedWidget({
                            col: Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        {lang === 'fa' ? 'ردیف شروع' : 'Start Row'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={4}
                        value={currentWidgetCfg.row}
                        onChange={(e) =>
                          updateSelectedWidget({
                            row: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        {lang === 'fa' ? 'عرض (ستون)' : 'Col Span'}
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={12}
                        value={currentWidgetCfg.colSpan}
                        onChange={(e) =>
                          updateSelectedWidget({
                            colSpan: Math.max(
                              2,
                              Math.min(12, Number(e.target.value) || 4)
                            ),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        {lang === 'fa' ? 'ارتفاع (ردیف)' : 'Row Span'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={4}
                        value={currentWidgetCfg.rowSpan}
                        onChange={(e) =>
                          updateSelectedWidget({
                            rowSpan: Math.max(
                              1,
                              Math.min(4, Number(e.target.value) || 1)
                            ),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                      />
                    </div>
                  </div>

                  {selectedWidget === 'note' && (
                    <div className="space-y-2">
                      <label className="text-xs text-zinc-400 block">
                        {lang === 'fa' ? 'متن یادداشت صفحه اصلی' : 'Ambient Note Text'}
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={profile.noteText}
                        onChange={(e) =>
                          onUpdateProfile({ noteText: e.target.value.slice(0, 240) })
                        }
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#050507] border border-white/10 text-white"
                      />
                    </div>
                  )}
                </div>

                {/* Weather Location & Theme Accent */}
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-5">
                  <h2 className="text-base font-medium text-white">
                    {lang === 'fa'
                      ? 'شهر آب‌وهوا و هویت بصری'
                      : 'Weather City & Visual Accent'}
                  </h2>

                  <form onSubmit={handleCitySearch} className="flex gap-2">
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => setCityQuery(e.target.value)}
                      placeholder={
                        lang === 'fa'
                          ? 'جستجوی شهر (مثلاً Tehran, Shiraz, Istanbul)...'
                          : 'Search city name...'
                      }
                      className="flex-1 px-3.5 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                    <button
                      type="submit"
                      disabled={searchingCity}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg bg-white/10 text-white hover:bg-white/20 inline-flex items-center gap-1.5"
                    >
                      <Search className="w-3.5 h-3.5" />
                      {searchingCity
                        ? '...'
                        : lang === 'fa'
                        ? 'جستجو'
                        : 'Search'}
                    </button>
                  </form>

                  {cityResults.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {cityResults.map((c, idx) => (
                        <button
                          key={`${c.name}_${idx}`}
                          type="button"
                          onClick={() => {
                            onUpdateProfile({
                              weatherCity: c.name.slice(0, 80),
                              weatherLat: c.latitude,
                              weatherLon: c.longitude,
                            });
                            setCityResults([]);
                            setCityQuery('');
                          }}
                          className="px-3 py-2 text-xs rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-start truncate"
                        >
                          {c.name} · {c.country}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {PRESET_CITIES.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            weatherCity: c.name,
                            weatherLat: c.latitude,
                            weatherLon: c.longitude,
                          })
                        }
                        className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                          profile.weatherCity === c.name
                            ? 'bg-white/15 border-white/30 text-white'
                            : 'bg-white/[0.02] border-white/[0.07] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] space-y-3">
                    <label className="text-xs text-zinc-400 block">
                      {lang === 'fa'
                        ? 'رنگ تاکیدی فوکوس ریموت کنترل'
                        : 'TV Focus Accent Color'}
                    </label>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {ACCENT_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => onUpdateProfile({ themeAccent: sw.hex })}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border ${
                            profile.themeAccent === sw.hex
                              ? 'border-white/40 bg-white/10 text-white'
                              : 'border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: sw.hex }}
                          />
                          <span>{sw.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USB DRIVE, 4K WALLPAPERS & SCREENSAVERS */}
          {activeTab === 'media' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl font-medium text-white">
                  {lang === 'fa'
                    ? 'هارد دیسک USB، والپیپرهای 4K و اسکرین‌سیور'
                    : 'USB Drive, 4K Wallpapers & Screensaver'}
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  {lang === 'fa'
                    ? 'پوشه اسکرین‌سیورها و والپیپرهای 4K روی هارد دیسک را مستقیم بخوانید و بدون کپی کردن در فضای ابری روی تلویزیون پخش کنید.'
                    : 'Read downloaded 4K videos and high-res photography directly from your connected USB hard drive.'}
                </p>
              </div>

              {/* USB Hard Drive Reader Card */}
              <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <HardDrive
                        className="w-5 h-5"
                        style={{ color: profile.themeAccent }}
                      />
                      <h2 className="text-base font-medium text-white">
                        {lang === 'fa'
                          ? 'اتصال پوشه هارد دیسک (USB / Local Storage)'
                          : 'Connect USB Hard Drive Folder'}
                      </h2>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {usbFolderName
                        ? `${lang === 'fa' ? 'پوشه متصل:' : 'Connected:'} ${usbFolderName} · ${localUsbMedia.length} ${
                            lang === 'fa' ? 'فایل مدیا شناسایی شد' : 'media files loaded'
                          }`
                        : lang === 'fa'
                        ? 'پشتیبانی از فایل‌های تصویر (JPG, PNG, WEBP, AVIF) و ویدیوهای 4K اسکرین‌سیور (MP4, WEBM, MOV, MKV)'
                        : 'Supports 4K photos (JPG, PNG, WEBP, AVIF) and video screensavers (MP4, WEBM, MOV, MKV)'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {isDirectoryPickerSupported() && (
                      <button
                        type="button"
                        onClick={onPickUsbFolder}
                        className="px-4 py-2 text-xs font-medium rounded-lg text-[#050507] inline-flex items-center gap-2 hover:opacity-90"
                        style={{ backgroundColor: profile.themeAccent }}
                      >
                        <FolderOpen className="w-4 h-4" />
                        {lang === 'fa'
                          ? 'انتخاب پوشه هارد دیسک'
                          : 'Select Hard Drive Folder'}
                      </button>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      webkitdirectory=""
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          onPickUsbFallbackFiles(e.target.files);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08] inline-flex items-center gap-2"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {lang === 'fa'
                        ? 'انتخاب فایل‌ها / پوشه (روش جایگزین)'
                        : 'Pick Files / Folder'}
                    </button>

                    {usbFolderName && (
                      <button
                        type="button"
                        onClick={onDisconnectUsb}
                        className="px-3 py-2 text-xs rounded-lg border border-red-500/30 text-red-300 hover:bg-red-500/10"
                      >
                        {lang === 'fa' ? 'قطع اتصال' : 'Disconnect'}
                      </button>
                    )}
                  </div>
                </div>

                {localUsbMedia.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                    {localUsbMedia.map((item) => {
                      const isActive =
                        profile.wallpaperSource === 'local_usb' &&
                        profile.wallpaperId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl overflow-hidden border transition-all ${
                            isActive
                              ? 'border-white/40 bg-white/[0.08]'
                              : 'border-white/[0.08] bg-[#06070A]'
                          }`}
                        >
                          <div className="aspect-video bg-black relative overflow-hidden">
                            {item.mediaType === 'video' ? (
                              <video
                                src={item.objectUrl}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                src={item.objectUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="p-3.5 space-y-2.5">
                            <div className="text-xs font-medium text-white truncate">
                              {item.name}
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
                              <span>
                                {item.mediaType === 'video' ? 'Video' : 'Photo'}
                                {item.width && item.height
                                  ? ` · ${item.width}×${item.height}`
                                  : ''}
                              </span>
                              <span>{formatBytes(item.sizeBytes)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateProfile({
                                  wallpaperSource: 'local_usb',
                                  wallpaperId: item.id,
                                })
                              }
                              className="w-full py-1.5 text-xs font-medium rounded-lg border border-white/10 bg-white/[0.05] hover:bg-white/[0.12] text-zinc-100"
                            >
                              {isActive
                                ? lang === 'fa'
                                  ? 'والپیپر فعال'
                                  : 'Active Wallpaper'
                                : lang === 'fa'
                                ? 'تنظیم به‌عنوان والپیپر'
                                : 'Set as Wallpaper'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Built-in 4K Architectural Gallery */}
              <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-4">
                <h2 className="text-base font-medium text-white">
                  {lang === 'fa'
                    ? 'گالری والپیپرهای 4K اختصاصی (آماده اجرا)'
                    : 'Curated 4K Architectural Gallery'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {GALLERY_WALLPAPERS.map((wall) => {
                    const active =
                      profile.wallpaperSource === 'gallery' &&
                      profile.wallpaperId === wall.id;
                    return (
                      <button
                        key={wall.id}
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            wallpaperSource: 'gallery',
                            wallpaperId: wall.id,
                          })
                        }
                        className={`text-start rounded-xl overflow-hidden border transition-all ${
                          active
                            ? 'ring-2 bg-white/[0.08] border-white/40'
                            : 'border-white/[0.08] bg-[#06070A] hover:border-white/20'
                        }`}
                        style={
                          active
                            ? ({ '--tw-ring-color': profile.themeAccent } as React.CSSProperties)
                            : undefined
                        }
                      >
                        <div className="aspect-video bg-black overflow-hidden">
                          <img
                            src={wall.url}
                            alt={lang === 'fa' ? wall.titleFa : wall.titleEn}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-3.5 space-y-1">
                          <div className="text-sm font-medium text-white">
                            {lang === 'fa' ? wall.titleFa : wall.titleEn}
                          </div>
                          <div className="text-xs text-zinc-400 tabular-nums">
                            {wall.subtitle} · {wall.resolution}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Screensaver Configuration + Cloud Media URLs */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-medium text-white">
                      {lang === 'fa'
                        ? 'تنظیمات موتور اسکرین‌سیور'
                        : 'Screensaver Engine Settings'}
                    </h2>
                    <button
                      type="button"
                      onClick={onStartScreensaver}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg text-[#050507]"
                      style={{ backgroundColor: profile.themeAccent }}
                    >
                      {lang === 'fa' ? 'اجرای فوری' : 'Launch Now'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400 block">
                      {lang === 'fa' ? 'منبع پخش اسکرین‌سیور' : 'Screensaver Source'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'mixed', fa: 'ترکیبی (هارد USB + ابری + گالری)', en: 'Mixed All' },
                          { id: 'local_usb', fa: 'فقط فایل‌های هارد دیسک', en: 'USB Drive Only' },
                          { id: 'gallery', fa: 'فقط گالری 4K', en: '4K Gallery' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateProfile({ screensaverSource: opt.id })
                          }
                          className={`px-3 py-1.5 text-xs rounded-lg border ${
                            profile.screensaverSource === opt.id
                              ? 'bg-white/15 border-white/30 text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400'
                          }`}
                        >
                          {lang === 'fa' ? opt.fa : opt.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-zinc-400 block mb-1.5">
                        {lang === 'fa'
                          ? 'زمان انتظار شروع (ثانیه)'
                          : 'Idle Timeout (sec)'}
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={3600}
                        value={profile.screensaverIdleSec}
                        onChange={(e) =>
                          onUpdateProfile({
                            screensaverIdleSec: Math.max(
                              15,
                              Math.min(3600, Number(e.target.value) || 120)
                            ),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-400 block mb-1.5">
                        {lang === 'fa'
                          ? 'مدت هر اسلاید (ثانیه)'
                          : 'Slide Duration (sec)'}
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={profile.screensaverTransitionSec}
                        onChange={(e) =>
                          onUpdateProfile({
                            screensaverTransitionSec: Math.max(
                              5,
                              Math.min(120, Number(e.target.value) || 18)
                            ),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between pt-2 border-t border-white/[0.06] cursor-pointer">
                    <span className="text-xs text-zinc-300">
                      {lang === 'fa'
                        ? 'نمایش ساعت و دما با محافظ سوختگی OLED روی اسکرین‌سیور'
                        : 'Show OLED-safe floating clock & temperature'}
                    </span>
                    <input
                      type="checkbox"
                      checked={profile.screensaverShowClock}
                      onChange={(e) =>
                        onUpdateProfile({ screensaverShowClock: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#E5B869]"
                    />
                  </label>
                </div>

                {/* Add Cloud 4K Wallpaper / Video URL */}
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-4">
                  <h2 className="text-base font-medium text-white">
                    {lang === 'fa'
                      ? 'افزودن لینک مستقیم 4K (ابری)'
                      : 'Add Direct 4K URL'}
                  </h2>
                  <form onSubmit={handleCreateMedia} className="space-y-3">
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={mediaTitle}
                      onChange={(e) => setMediaTitle(e.target.value)}
                      placeholder={lang === 'fa' ? 'عنوان والپیپر یا ویدیو' : 'Title'}
                      className="w-full px-3.5 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                    <input
                      type="url"
                      required
                      maxLength={1000}
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      placeholder="https://.../aerial_4k.mp4"
                      dir="ltr"
                      className="w-full px-3.5 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={mediaType}
                        onChange={(e) =>
                          setMediaType(e.target.value as 'image' | 'video')
                        }
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                      >
                        <option value="image">
                          {lang === 'fa' ? 'تصویر 4K' : '4K Image'}
                        </option>
                        <option value="video">
                          {lang === 'fa' ? 'ویدیو 4K' : '4K Video'}
                        </option>
                      </select>
                      <select
                        value={mediaUsage}
                        onChange={(e) =>
                          setMediaUsage(
                            e.target.value as 'wallpaper' | 'screensaver' | 'both'
                          )
                        }
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                      >
                        <option value="both">
                          {lang === 'fa' ? 'هر دو' : 'Both'}
                        </option>
                        <option value="wallpaper">
                          {lang === 'fa' ? 'والپیپر' : 'Wallpaper'}
                        </option>
                        <option value="screensaver">
                          {lang === 'fa' ? 'اسکرین‌سیور' : 'Screensaver'}
                        </option>
                      </select>
                      <input
                        type="text"
                        maxLength={30}
                        value={mediaRes}
                        onChange={(e) => setMediaRes(e.target.value)}
                        dir="ltr"
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {lang === 'fa' ? 'ذخیره در لیست ابری' : 'Save Cloud Media'}
                    </button>
                  </form>

                  {cloudMedia.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/[0.06] max-h-48 overflow-y-auto">
                      {cloudMedia.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#06070A] border border-white/[0.06]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs text-white truncate">{m.title}</div>
                            <div className="text-[11px] text-zinc-500">
                              {m.mediaType} · {m.resolutionLabel || '4K'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateProfile({
                                  wallpaperSource: 'url',
                                  wallpaperId: m.id,
                                  customWallpaperUrl: m.url,
                                })
                              }
                              className="text-xs text-zinc-300 hover:text-white px-2 py-1 rounded bg-white/[0.06]"
                            >
                              {lang === 'fa' ? 'اعمال' : 'Use'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCloudMedia(m.id)}
                              className="text-zinc-500 hover:text-red-400 p-1"
                              aria-label="Delete media"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TV APPS & SHORTCUTS */}
          {activeTab === 'apps' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-medium text-white">
                    {lang === 'fa'
                      ? 'مدیریت و شخصی‌سازی آیکون اپلیکیشن‌ها'
                      : 'TV Launcher App Dock & Icons'}
                  </h1>
                  <p className="text-sm text-zinc-400 mt-1">
                    {lang === 'fa'
                      ? 'آیکون‌ها به‌صورت مینیمال بدون کادر و بدون متن روی صفحه تلویزیون نمایش داده می‌شوند. ظاهر هر آیکون را در اینجا شخصی‌سازی کنید.'
                      : 'App icons render nameless and unboxed on the home screen. Customize any glyph, color, or custom image URL below.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetAllAppsColor('#FFFFFF')}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-100 whitespace-nowrap shrink-0"
                  >
                    {lang === 'fa' ? 'همه آیکون‌ها سفید مینیمال' : 'All Icons Minimal White'}
                  </button>
                  <button
                    type="button"
                    onClick={onRescanTvApps}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-100 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {lang === 'fa' ? 'اسکن مجدد اپ‌های تلویزیون' : 'Rescan Installed TV Apps'}
                  </button>
                </div>
              </div>

              {/* Native Auto-Detection Status */}
              <div className="p-5 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-white">
                      {lang === 'fa'
                        ? 'شناسایی خودکار برنامه‌های نصب‌شده روی تلویزیون'
                        : 'Automatic Android TV App Discovery'}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {isNativeTvBridge
                        ? `${detectedApps.length} ${
                            lang === 'fa'
                              ? 'برنامه نصب‌شده روی این دستگاه اندروید تی‌وی شناسایی شد'
                              : 'installed apps detected directly from this Android TV'
                          }`
                        : lang === 'fa'
                        ? 'در مرورگر دسکتاپ هستید — پس از نصب پوسته سبک APK روی اندروید تی‌وی، تمام اپ‌های نصب‌شده به‌صورت خودکار ظاهر می‌شوند و آیکون هرکدام را می‌توانید اینجا تغییر دهید.'
                        : 'Running in browser preview — once opened inside the Atabak tv wrapper APK on Android TV, all installed apps auto-populate here and can be customized.'}
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400">
                    {isNativeTvBridge
                      ? lang === 'fa'
                        ? 'متصل به اندروید تی‌وی'
                        : 'Native Bridge Active'
                      : lang === 'fa'
                      ? 'حالت پیش‌نمایش وب'
                      : 'Web Preview'}
                  </span>
                </div>

                {detectedApps.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {detectedApps.map((app) => {
                      const override = apps.find(
                        (a) => a.packageName && a.packageName === app.packageName
                      );
                      return (
                        <div
                          key={app.id}
                          className="p-3 rounded-xl border border-white/[0.07] bg-[#06070A] flex items-center justify-between gap-3 min-w-0"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 flex items-center justify-center shrink-0 overflow-hidden">
                              {override?.customIconUrl ? (
                                <img
                                  src={override.customIconUrl}
                                  alt={app.title}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 object-contain"
                                />
                              ) : override ? (
                                <AppIconGlyph
                                  iconKey={override.iconKey}
                                  className="w-6 h-6"
                                  color={override.accentColor || '#FFFFFF'}
                                />
                              ) : app.iconDataUrl ? (
                                <img
                                  src={app.iconDataUrl}
                                  alt={app.title}
                                  className="w-7 h-7 object-contain"
                                />
                              ) : (
                                <AppIconGlyph iconKey="tv" className="w-5 h-5" color="#FFFFFF" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-white truncate">
                                {app.title}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate" dir="ltr">
                                {app.packageName}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCustomizeDetectedApp(app)}
                            className="px-2.5 py-1 text-[11px] rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.06] shrink-0"
                          >
                            {override
                              ? lang === 'fa'
                                ? 'ویرایش آیکون'
                                : 'Edit Icon'
                              : lang === 'fa'
                              ? 'شخصی‌سازی'
                              : 'Customize'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <form
                  onSubmit={handleCreateApp}
                  className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-4 h-fit"
                >
                  <h2 className="text-base font-medium text-white">
                    {lang === 'fa' ? 'افزودن میانبر جدید' : 'Add Shortcut'}
                  </h2>

                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">
                      {lang === 'fa' ? 'نام اپلیکیشن' : 'App Title'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={appTitle}
                      onChange={(e) => setAppTitle(e.target.value)}
                      placeholder="Plex / Filimo / Kodi"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">
                      {lang === 'fa'
                        ? 'شناسه پکیج اندروید تی‌وی (اختیاری)'
                        : 'Android Package ID (Optional)'}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={appPackage}
                      onChange={(e) => setAppPackage(e.target.value)}
                      placeholder="com.plexapp.android"
                      dir="ltr"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">
                      {lang === 'fa' ? 'لینک وب جایگزین' : 'Fallback Web URL'}
                    </label>
                    <input
                      type="url"
                      maxLength={500}
                      value={appUrl}
                      onChange={(e) => setAppUrl(e.target.value)}
                      placeholder="https://app.plex.tv"
                      dir="ltr"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400 block">
                      {lang === 'fa' ? 'انتخاب آیکون مینیمال' : 'Minimal Icon Glyph'}
                    </label>
                    <div className="grid grid-cols-8 gap-1.5">
                      {APP_ICON_KEYS.map((item) => {
                        const selected = appIcon === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            title={item.label}
                            onClick={() => setAppIcon(item.key)}
                            className={`h-8 rounded-lg border flex items-center justify-center transition-colors ${
                              selected
                                ? 'bg-white/15 border-white/40 text-white'
                                : 'bg-[#050507] border-white/[0.08] text-zinc-400 hover:text-white'
                            }`}
                          >
                            <AppIconGlyph
                              iconKey={item.key}
                              className="w-4 h-4"
                              color={selected ? appAccent : undefined}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400 block">
                      {lang === 'fa' ? 'رنگ آیکون' : 'Icon Color'}
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {ICON_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setAppAccent(hex)}
                          aria-label={`Select color ${hex}`}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            appAccent.toLowerCase() === hex.toLowerCase()
                              ? 'scale-110 border-white ring-2 ring-white/30'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={appAccent}
                        onChange={(e) => setAppAccent(e.target.value)}
                        className="w-8 h-7 rounded bg-[#050507] border border-white/10 p-0.5 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">
                      {lang === 'fa'
                        ? 'لینک تصویر / SVG آیکون دلخواه (اختیاری)'
                        : 'Custom Icon Image / SVG URL (Optional)'}
                    </label>
                    <input
                      type="url"
                      maxLength={1000}
                      value={appCustomIconUrl}
                      onChange={(e) => setAppCustomIconUrl(e.target.value)}
                      placeholder="https://.../icon.svg"
                      dir="ltr"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 text-xs font-medium rounded-lg text-[#050507] inline-flex items-center justify-center gap-2"
                    style={{ backgroundColor: profile.themeAccent }}
                  >
                    <Plus className="w-4 h-4" />
                    {lang === 'fa' ? 'افزودن به داک تلویزیون' : 'Add to TV Dock'}
                  </button>
                </form>

                <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
                  {apps
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((app) => {
                      const isEditing = editingAppId === app.id;
                      return (
                        <div
                          key={app.id}
                          className={`p-4 rounded-xl border bg-[#0B0C11] space-y-4 transition-colors ${
                            isEditing ? 'border-white/30 sm:col-span-2' : 'border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-10 h-10 flex items-center justify-center shrink-0">
                                {app.customIconUrl ? (
                                  <img
                                    src={app.customIconUrl}
                                    alt={app.title}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 object-contain"
                                  />
                                ) : (
                                  <AppIconGlyph
                                    iconKey={app.iconKey}
                                    className="w-7 h-7"
                                    color={app.accentColor || '#FFFFFF'}
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-white truncate">
                                  {app.title}
                                </div>
                                <div className="text-xs text-zinc-400 truncate" dir="ltr">
                                  {app.packageName || app.launchUrl || 'Web shortcut'}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingAppId(isEditing ? null : app.id)
                                }
                                className={`px-2.5 py-1.5 text-xs rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                                  isEditing
                                    ? 'border-white/30 bg-white/10 text-white'
                                    : 'border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.05]'
                                }`}
                              >
                                {isEditing ? (
                                  <>
                                    <X className="w-3.5 h-3.5" />
                                    {lang === 'fa' ? 'بستن' : 'Done'}
                                  </>
                                ) : (
                                  <>
                                    <Pencil className="w-3.5 h-3.5" />
                                    {lang === 'fa' ? 'شخصی‌سازی' : 'Customize'}
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteApp(app.id)}
                                className="p-2 text-zinc-500 hover:text-red-400 transition-colors shrink-0"
                                aria-label={`Remove ${app.title}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="pt-3 border-t border-white/[0.07] space-y-4">
                              <div className="space-y-2">
                                <label className="text-[11px] text-zinc-400 block">
                                  {lang === 'fa' ? 'تغییر فرم آیکون' : 'Select Glyph'}
                                </label>
                                <div className="grid grid-cols-8 gap-1.5">
                                  {APP_ICON_KEYS.map((item) => {
                                    const activeGlyph =
                                      !app.customIconUrl && app.iconKey === item.key;
                                    return (
                                      <button
                                        key={item.key}
                                        type="button"
                                        title={item.label}
                                        onClick={() =>
                                          onUpdateApp(app.id, {
                                            iconKey: item.key,
                                            customIconUrl: '',
                                          })
                                        }
                                        className={`h-9 rounded-lg border flex items-center justify-center transition-colors ${
                                          activeGlyph
                                            ? 'bg-white/15 border-white/40 text-white'
                                            : 'bg-[#050507] border-white/[0.08] text-zinc-400 hover:text-white'
                                        }`}
                                      >
                                        <AppIconGlyph
                                          iconKey={item.key}
                                          className="w-4 h-4"
                                          color={
                                            activeGlyph
                                              ? app.accentColor || '#FFFFFF'
                                              : undefined
                                          }
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                                <div className="space-y-2">
                                  <label className="text-[11px] text-zinc-400 block">
                                    {lang === 'fa' ? 'رنگ آیکون' : 'Icon Color'}
                                  </label>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {ICON_COLOR_SWATCHES.map((hex) => (
                                      <button
                                        key={hex}
                                        type="button"
                                        onClick={() =>
                                          onUpdateApp(app.id, { accentColor: hex })
                                        }
                                        aria-label={`Set ${app.title} color ${hex}`}
                                        className={`w-6 h-6 rounded-full border transition-transform ${
                                          (app.accentColor || '#FFFFFF').toLowerCase() ===
                                          hex.toLowerCase()
                                            ? 'scale-110 border-white ring-2 ring-white/30'
                                            : 'border-white/20'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                      />
                                    ))}
                                    <input
                                      type="color"
                                      value={app.accentColor || '#FFFFFF'}
                                      onChange={(e) =>
                                        onUpdateApp(app.id, {
                                          accentColor: e.target.value,
                                        })
                                      }
                                      className="w-8 h-7 rounded bg-[#050507] border border-white/10 p-0.5 cursor-pointer"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] text-zinc-400 block">
                                    {lang === 'fa'
                                      ? 'لینک تصویر / SVG آیکون سفارشی'
                                      : 'Custom Icon Image / SVG URL'}
                                  </label>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="url"
                                      maxLength={1000}
                                      value={app.customIconUrl || ''}
                                      onChange={(e) =>
                                        onUpdateApp(app.id, {
                                          customIconUrl: e.target.value.slice(0, 1000),
                                        })
                                      }
                                      placeholder="https://.../custom-icon.svg"
                                      dir="ltr"
                                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#050507] border border-white/10 text-white"
                                    />
                                    {app.customIconUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateApp(app.id, { customIconUrl: '' })
                                        }
                                        className="px-2.5 py-1.5 text-xs rounded-lg border border-white/10 text-zinc-300 hover:text-white"
                                      >
                                        {lang === 'fa' ? 'حذف' : 'Clear'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AUTO-UPDATE OTA & ANDROID TV WRAPPER */}
          {activeTab === 'ota' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl font-medium text-white">
                  {lang === 'fa'
                    ? 'آپدیت خودکار (OTA) و استقرار دائمی روی اندروید تی‌وی'
                    : 'Auto-Update (OTA) & Permanent Android TV Setup'}
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  {lang === 'fa'
                    ? 'این لانچر به‌صورت مستقیم از آدرس پابلیش‌شده در AI Studio بارگذاری می‌شود؛ یعنی با هر تغییر کد و Publish، تلویزیون خودکار آپدیت می‌شود بدون اینکه هارد دیسک را دوباره وصل کنید.'
                    : 'The launcher loads from your live published AI Studio URL. Every Publish updates the TV automatically with zero cable or drive re-plugging.'}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Sparkles
                        className="w-5 h-5"
                        style={{ color: profile.themeAccent }}
                      />
                      <h2 className="text-base font-medium text-white">
                        {lang === 'fa'
                          ? 'موتور بررسی خودکار نسخه جدید'
                          : 'OTA Release Watcher'}
                      </h2>
                    </div>

                    <button
                      type="button"
                      disabled={checkingOta}
                      onClick={async () => {
                        setCheckingOta(true);
                        try {
                          await onCheckOtaNow();
                        } finally {
                          setCheckingOta(false);
                        }
                      }}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.05] text-white hover:bg-white/[0.1] inline-flex items-center gap-1.5"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${checkingOta ? 'animate-spin' : ''}`}
                      />
                      {lang === 'fa' ? 'بررسی فوری' : 'Check Now'}
                    </button>
                  </div>

                  <div className="space-y-2 text-xs text-zinc-300 bg-[#050507] p-4 rounded-xl border border-white/[0.06]">
                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-400">
                        {lang === 'fa' ? 'شناسه بیلد فعلی:' : 'Active Build ID:'}
                      </span>
                      <span className="font-mono-tabular text-white">
                        {versionInfo?.buildId || 'loading...'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-400">
                        {lang === 'fa' ? 'آدرس ابری پابلیش:' : 'Live Cloud URL:'}
                      </span>
                      <span
                        className="font-mono-tabular text-zinc-200 truncate max-w-[260px]"
                        dir="ltr"
                      >
                        {livePublishedUrl}
                      </span>
                    </div>
                  </div>

                  {otaPendingVersion && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
                      <span className="text-xs text-amber-200">
                        {lang === 'fa'
                          ? `نسخه جدید (${otaPendingVersion}) آماده است.`
                          : `Update ${otaPendingVersion} available.`}
                      </span>
                      <button
                        type="button"
                        onClick={onApplyOtaUpdate}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-400 text-[#050507]"
                      >
                        {lang === 'fa' ? 'اعمال آپدیت' : 'Reload'}
                      </button>
                    </div>
                  )}

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-zinc-300">
                      {lang === 'fa'
                        ? 'بررسی خودکار آپدیت در پس‌زمینه تلویزیون'
                        : 'Auto-poll for new AI Studio publishes'}
                    </span>
                    <input
                      type="checkbox"
                      checked={profile.autoUpdateEnabled}
                      onChange={(e) =>
                        onUpdateProfile({ autoUpdateEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#E5B869]"
                    />
                  </label>

                  <div>
                    <label className="text-xs text-zinc-400 block mb-1.5">
                      {lang === 'fa'
                        ? 'بازه زمانی چک کردن نسخه جدید (ثانیه)'
                        : 'Check Interval (seconds)'}
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={3600}
                      value={profile.autoUpdateIntervalSec}
                      onChange={(e) =>
                        onUpdateProfile({
                          autoUpdateIntervalSec: Math.max(
                            30,
                            Math.min(3600, Number(e.target.value) || 60)
                          ),
                        })
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#050507] border border-white/10 text-white tabular-nums"
                    />
                  </div>
                </div>

                {/* Step-by-step Android Studio & Xiaomi Mi Box Guide */}
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-4">
                  <h2 className="text-base font-medium text-white">
                    {lang === 'fa'
                      ? 'راهنمای مرحله‌به‌مرحله Android Studio و نصب روی Xiaomi Mi Box'
                      : 'Android Studio to Xiaomi Mi Box Guide'}
                  </h2>
                  <ol className="text-xs text-zinc-300 space-y-2.5 list-decimal list-inside leading-relaxed">
                    <li>
                      {lang === 'fa'
                        ? 'در Android Studio روی New Project کلیک کنید، گزینه Empty Views Activity را انتخاب کنید، Package name را برابر com.atabaktv.launcher، حداقل SDK را API 26 (Android 8.0) و Build language را Kotlin DSL (build.gradle.kts) بگذارید.'
                        : 'In Android Studio choose New Project → Empty Views Activity, set Package name to com.atabaktv.launcher, Minimum SDK to API 26 (Android 8.0), and Build language to Kotlin DSL (build.gradle.kts).'}
                    </li>
                    <li>
                      {lang === 'fa'
                        ? 'آدرس پابلیش‌شده را پایین وارد کنید، سپس فقط فایل‌های AndroidManifest.xml و MainActivity.kt ساخته‌شده توسط Android Studio را جایگزین کنید (خط اول package را با نام پکیج پروژه خودتان یکی نگه دارید). فایل build.gradle.kts را کامل پاک نکنید؛ فقط مطمئن شوید minSdk = 26 است.'
                        : 'Paste your published URL below, then replace only AndroidManifest.xml and the generated MainActivity.kt inside app/src/main/java/<your-package>/ (keep line 1 package matching your project). Do not overwrite your full build.gradle.kts—just verify minSdk = 26.'}
                    </li>
                    <li>
                      {lang === 'fa'
                        ? 'از منوی بالا مسیر Build → Build App Bundle(s) / APK(s) → Build APK(s) را بزنید و روی locate کلیک کنید تا فایل app-debug.apk باز شود.'
                        : 'Open Build → Build App Bundle(s) / APK(s) → Build APK(s), then click locate to open app/build/outputs/apk/debug/app-debug.apk.'}
                    </li>
                    <li>
                      {lang === 'fa'
                        ? 'فایل app-debug.apk را با فلش USB یا برنامه Send Files to TV به Xiaomi Mi Box بفرستید. در تنظیمات Mi Box بخش Security & Restrictions دسترسی Unknown Sources را برای File Manager یا Send Files to TV فعال کرده و APK را نصب کنید.'
                        : 'Transfer app-debug.apk to your Xiaomi Mi Box via USB drive or Send Files to TV. In Mi Box Settings → Security & Restrictions, allow Unknown Sources for File Manager / Send Files to TV and install the APK.'}
                    </li>
                    <li>
                      {lang === 'fa'
                        ? 'برنامه Atabak tv را از لیست Apps روی Mi Box باز کنید و دسترسی حافظه/مدیا را تایید کنید تا هارد USB و تمام برنامه‌های نصب‌شده شناسایی شوند.'
                        : 'Open Atabak tv from your Mi Box Apps row and grant media storage permission so installed apps and external USB 4K drives appear automatically.'}
                    </li>
                  </ol>
                </div>
              </div>

              {/* Wrapper Configuration Bar */}
              <div className="p-5 rounded-2xl border border-white/[0.08] bg-[#0B0C11] grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1.5">
                    {lang === 'fa'
                      ? 'آدرس پابلیش‌شده برنامه (Published AI Studio URL)'
                      : 'Published AI Studio URL'}
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={wrapperUrlOverride}
                    onChange={(e) => setWrapperUrlOverride(e.target.value)}
                    placeholder={livePublishedUrl}
                    className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg bg-[#050507] border border-white/10 text-white"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-400 block mb-1.5">
                    {lang === 'fa' ? 'شناسه پکیج پروژه (Package ID)' : 'Android Package ID'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={wrapperPackageId}
                    onChange={(e) => setWrapperPackageId(e.target.value)}
                    placeholder="com.atabaktv.launcher"
                    className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg bg-[#050507] border border-white/10 text-white"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-400 block mb-1.5">
                    {lang === 'fa' ? 'حالت اجرا روی تلویزیون' : 'TV Launch Mode'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#050507] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setLaunchAsHome(false)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        !launchAsHome
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {lang === 'fa' ? 'اپلیکیشن عادی' : 'Regular TV App'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLaunchAsHome(true)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        launchAsHome
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {lang === 'fa' ? 'لانچر پیش‌فرض Home' : 'Home Launcher'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Copyable Kotlin + Manifest + Gradle Code */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-tabular text-zinc-300">
                      app/src/main/AndroidManifest.xml
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText('manifest', getAndroidManifestTemplate(launchAsHome))
                      }
                      className="px-3 py-1.5 text-xs rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'manifest' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'manifest'
                        ? lang === 'fa'
                          ? 'کپی شد'
                          : 'Copied'
                        : lang === 'fa'
                        ? 'کپی کد'
                        : 'Copy'}
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 rounded-xl bg-[#050507] border border-white/[0.06] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-72"
                  >
                    {getAndroidManifestTemplate(launchAsHome)}
                  </pre>
                </div>

                <div className="p-5 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-tabular text-zinc-300">
                      app/build.gradle.kts
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          'gradle',
                          getAndroidBuildGradleTemplate(wrapperPackageId)
                        )
                      }
                      className="px-3 py-1.5 text-xs rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'gradle' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'gradle'
                        ? lang === 'fa'
                          ? 'کپی شد'
                          : 'Copied'
                        : lang === 'fa'
                        ? 'کپی کد'
                        : 'Copy'}
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 rounded-xl bg-[#050507] border border-white/[0.06] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-72"
                  >
                    {getAndroidBuildGradleTemplate(wrapperPackageId)}
                  </pre>
                </div>

                <div className="lg:col-span-2 p-5 rounded-2xl border border-white/[0.08] bg-[#0B0C11] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-tabular text-zinc-300">
                      MainActivity.kt
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          'kotlin',
                          getMainActivityTemplate(
                            effectiveWrapperUrl,
                            wrapperPackageId,
                            launchAsHome
                          )
                        )
                      }
                      className="px-3 py-1.5 text-xs rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'kotlin' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'kotlin'
                        ? lang === 'fa'
                          ? 'کپی شد'
                          : 'Copied'
                        : lang === 'fa'
                        ? 'کپی کد'
                        : 'Copy'}
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 rounded-xl bg-[#050507] border border-white/[0.06] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-80"
                  >
                    {getMainActivityTemplate(
                      effectiveWrapperUrl,
                      wrapperPackageId,
                      launchAsHome
                    )}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
