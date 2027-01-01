import React from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  Sun,
  Wind,
} from 'lucide-react';
import {
  getJalaliCalendarSummary,
  getWeekdayLabels,
} from '../services/jalaliCalendar';
import { describeWeatherCode } from '../services/weatherService';
import { LauncherLanguage, WeatherData, WidgetConfig } from '../types/launcher';

function WeatherGlyph({
  kind,
  className = 'w-6 h-6',
}: {
  kind: 'sun' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog';
  className?: string;
}) {
  switch (kind) {
    case 'sun':
      return <Sun className={className} strokeWidth={1.6} />;
    case 'rain':
      return <CloudRain className={className} strokeWidth={1.6} />;
    case 'snow':
      return <CloudSnow className={className} strokeWidth={1.6} />;
    case 'storm':
      return <CloudLightning className={className} strokeWidth={1.6} />;
    case 'fog':
      return <CloudFog className={className} strokeWidth={1.6} />;
    default:
      return <Cloud className={className} strokeWidth={1.6} />;
  }
}

export const ClockWidget: React.FC<{
  now: Date;
  config: WidgetConfig;
  lang: LauncherLanguage;
  accent: string;
}> = ({ now, config, lang, accent }) => {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const pad = (n: number) => String(n).padStart(2, '0');

  const jalali = getJalaliCalendarSummary(now, lang);

  if (config.variant === 'analog') {
    const secDeg = seconds * 6;
    const minDeg = minutes * 6 + seconds * 0.1;
    const hrDeg = (hours % 12) * 30 + minutes * 0.5;

    return (
      <div className="liquid-glass-widget h-full flex items-center gap-4 px-4 py-3">
        <svg
          viewBox="0 0 120 120"
          className="relative z-10 w-16 h-16 shrink-0"
          aria-label="Analog clock"
        >
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.5"
          />
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i * 30 * Math.PI) / 180;
            const x1 = 60 + Math.sin(angle) * 45;
            const y1 = 60 - Math.cos(angle) * 45;
            const x2 = 60 + Math.sin(angle) * 50;
            const y2 = 60 - Math.cos(angle) * 50;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={i % 3 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.26)'}
                strokeWidth={i % 3 === 0 ? '1.8' : '1'}
                strokeLinecap="round"
              />
            );
          })}
          <line
            x1="60"
            y1="60"
            x2={60 + Math.sin((hrDeg * Math.PI) / 180) * 28}
            y2={60 - Math.cos((hrDeg * Math.PI) / 180) * 28}
            stroke="#F4F4F5"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <line
            x1="60"
            y1="60"
            x2={60 + Math.sin((minDeg * Math.PI) / 180) * 39}
            y2={60 - Math.cos((minDeg * Math.PI) / 180) * 39}
            stroke="#F4F4F5"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="60"
            y1="60"
            x2={60 + Math.sin((secDeg * Math.PI) / 180) * 43}
            y2={60 - Math.cos((secDeg * Math.PI) / 180) * 43}
            stroke={accent}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="60" cy="60" r="2.6" fill={accent} />
        </svg>
        <div className="relative z-10 min-w-0 space-y-0.5">
          <div
            dir="ltr"
            className="text-xl font-light tracking-tight font-mono-tabular text-white"
          >
            {pad(hours)}:{pad(minutes)}
          </div>
          <p className="text-[11px] text-zinc-200/90 truncate">
            {lang === 'fa' ? jalali.fullFormattedFa : jalali.gregorianFormatted}
          </p>
        </div>
      </div>
    );
  }

  if (config.variant === 'split') {
    return (
      <div className="liquid-glass-widget h-full flex flex-col justify-between px-4 py-3">
        <div className="relative z-10 flex items-baseline gap-2" dir="ltr">
          <span className="text-4xl font-extralight tracking-tighter font-mono-tabular text-white">
            {pad(hours)}
          </span>
          <span
            className="text-2xl font-light font-mono-tabular opacity-65"
            style={{ color: accent }}
          >
            :
          </span>
          <span className="text-4xl font-light tracking-tighter font-mono-tabular text-zinc-100">
            {pad(minutes)}
          </span>
          <span className="text-xs font-mono-tabular text-zinc-300/80 ms-0.5">
            {pad(seconds)}
          </span>
        </div>
        <div className="relative z-10 flex items-center gap-1.5 text-[10px] text-zinc-200/90 pt-1.5 border-t border-white/10">
          <span>{jalali.weekdayName}</span>
          <span aria-hidden="true">·</span>
          <span>
            {jalali.dayFormatted} {jalali.monthName} {jalali.year}
          </span>
        </div>
      </div>
    );
  }

  // Default: 'editorial'
  return (
    <div className="liquid-glass-widget h-full flex flex-col justify-center px-4 py-3">
      <div
        dir="ltr"
        className="relative z-10 text-4xl lg:text-5xl font-extralight tracking-tight font-display tabular-nums text-white leading-none"
      >
        {pad(hours)}:{pad(minutes)}
        <span className="text-sm font-light text-zinc-300/80 ms-1.5 font-mono-tabular">
          {pad(seconds)}
        </span>
      </div>
      <div className="relative z-10 mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-200/90">
        <span>{lang === 'fa' ? jalali.fullFormattedFa : jalali.gregorianFormatted}</span>
        {lang === 'fa' && (
          <>
            <span aria-hidden="true" className="text-zinc-400">
              ·
            </span>
            <span className="text-zinc-300/80 text-[10px]">{jalali.gregorianFormatted}</span>
          </>
        )}
      </div>
    </div>
  );
};

export const CalendarWidget: React.FC<{
  now: Date;
  config: WidgetConfig;
  lang: LauncherLanguage;
  accent: string;
}> = ({ now, config, lang, accent }) => {
  const summary = getJalaliCalendarSummary(now, lang);
  const weekdays = getWeekdayLabels(lang);

  if (config.variant === 'day') {
    return (
      <div className="liquid-glass-widget h-full flex items-center justify-between px-4 py-2.5">
        <div className="relative z-10 space-y-0.5">
          <div className="text-[10px] text-zinc-300/85">{summary.weekdayName}</div>
          <div className="text-sm font-medium text-white">
            {summary.monthName} {summary.year}
          </div>
          <div className="text-[10px] text-zinc-300/80">{summary.gregorianFormatted}</div>
        </div>
        <div
          className="relative z-10 text-3xl font-light font-display tabular-nums leading-none"
          style={{ color: accent }}
        >
          {summary.dayFormatted}
        </div>
      </div>
    );
  }

  // Default: 'month'
  return (
    <div className="liquid-glass-widget h-full flex flex-col justify-between px-3.5 py-2.5">
      <div className="relative z-10 flex items-center justify-between pb-1.5 border-b border-white/10">
        <span className="text-xs font-medium text-white">
          {summary.monthName} {summary.year}
        </span>
        <span className="text-[10px] text-zinc-300/85 tabular-nums">
          {summary.gregorianFormatted}
        </span>
      </div>

      <div className="relative z-10 grid grid-cols-7 gap-0.5 pt-1.5 text-center">
        {weekdays.map((wd) => (
          <div key={wd} className="text-[9px] text-zinc-400 font-medium pb-0.5">
            {wd}
          </div>
        ))}
        {summary.gridDays.map((cell, idx) => (
          <div
            key={idx}
            className={`text-[10px] py-0.5 rounded tabular-nums transition-colors ${
              cell.isToday
                ? 'font-semibold text-[#050507]'
                : cell.isCurrentMonth
                ? 'text-zinc-100'
                : 'text-zinc-500'
            }`}
            style={cell.isToday ? { backgroundColor: accent } : undefined}
          >
            {cell.dayFormatted}
          </div>
        ))}
      </div>
    </div>
  );
};

export const WeatherWidget: React.FC<{
  weather: WeatherData | null;
  weatherLoading: boolean;
  cityFallback: string;
  config: WidgetConfig;
  lang: LauncherLanguage;
  accent: string;
}> = ({ weather, weatherLoading, cityFallback, config, lang, accent }) => {
  if (weatherLoading && !weather) {
    return (
      <div className="liquid-glass-widget h-full flex items-center justify-between px-4 py-3 animate-pulse">
        <div className="relative z-10 space-y-1.5">
          <div className="h-3 w-20 bg-white/15 rounded" />
          <div className="h-6 w-12 bg-white/15 rounded" />
        </div>
        <div className="relative z-10 h-7 w-7 bg-white/15 rounded-full" />
      </div>
    );
  }

  const temp = weather ? weather.temperature : '--';
  const info = describeWeatherCode(weather?.weatherCode ?? 0, lang);

  if (config.variant === 'compact') {
    return (
      <div className="liquid-glass-widget h-full flex items-center justify-between px-4 py-2.5">
        <div className="relative z-10">
          <div className="text-[10px] text-zinc-300/85">{weather?.city || cityFallback}</div>
          <div className="text-2xl font-light tabular-nums text-white" dir="ltr">
            {temp}°C
          </div>
          <div className="text-[10px] text-zinc-200/90">{info.label}</div>
        </div>
        <div className="relative z-10" style={{ color: accent }}>
          <WeatherGlyph kind={info.kind} className="w-7 h-7" />
        </div>
      </div>
    );
  }

  // Default: 'forecast'
  return (
    <div className="liquid-glass-widget h-full flex flex-col justify-between px-4 py-3">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-200/90">
            <span className="font-medium text-white">{weather?.city || cityFallback}</span>
            <span aria-hidden="true">·</span>
            <span>{info.label}</span>
          </div>
          <div className="text-3xl font-extralight tabular-nums text-white mt-0.5 leading-none" dir="ltr">
            {temp}°
          </div>
          {weather && (
            <div className="flex items-center gap-3 text-[10px] text-zinc-300/85 mt-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3 h-3" />
                {weather.humidity}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3 h-3" />
                {weather.windSpeed} km/h
              </span>
            </div>
          )}
        </div>
        <div style={{ color: accent }}>
          <WeatherGlyph kind={info.kind} className="w-7 h-7" />
        </div>
      </div>

      {weather && weather.daily.length > 0 && (
        <div className="relative z-10 grid grid-cols-3 gap-1.5 pt-2 mt-2 border-t border-white/10">
          {weather.daily.map((day) => {
            const d = new Date(day.dateIso + 'T12:00:00');
            const label = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
              weekday: 'short',
            }).format(d);
            const dayDesc = describeWeatherCode(day.weatherCode, lang);
            return (
              <div
                key={day.dateIso}
                className="flex flex-col items-center py-1 rounded-lg bg-white/[0.06]"
              >
                <span className="text-[9px] text-zinc-300/85">{label}</span>
                <div className="my-0.5 text-zinc-100">
                  <WeatherGlyph kind={dayDesc.kind} className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] tabular-nums text-zinc-100" dir="ltr">
                  {day.tempMax}° / {day.tempMin}°
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const NoteWidget: React.FC<{
  noteText: string;
  lang: LauncherLanguage;
  accent: string;
}> = ({ noteText, lang, accent }) => {
  return (
    <div className="liquid-glass-widget h-full flex items-center gap-2.5 px-4 py-2.5">
      <span
        className="relative z-10 w-1.5 h-1.5 rounded-full shrink-0 opacity-85"
        style={{ backgroundColor: accent }}
        aria-hidden="true"
      />
      <p className="relative z-10 text-xs text-zinc-100 leading-relaxed line-clamp-2">
        {noteText ||
          (lang === 'fa'
            ? 'یادداشت شخصی خود را از کنترل پنل ابری تنظیم کنید'
            : 'Set your ambient message in the Cloud Control Panel')}
      </p>
    </div>
  );
};
