import React, { useEffect, useState } from 'react';
import { getJalaliCalendarSummary } from '../services/jalaliCalendar';
import { LauncherLanguage, WeatherData } from '../types/launcher';

export interface ScreensaverSlide {
  id: string;
  title: string;
  url: string;
  mediaType: 'image' | 'video';
  sourceLabel: string;
}

export const ScreensaverOverlay: React.FC<{
  slides: ScreensaverSlide[];
  transitionSec: number;
  showClock: boolean;
  lang: LauncherLanguage;
  weather: WeatherData | null;
  onExit: () => void;
}> = ({ slides, transitionSec, showClock, lang, weather, onExit }) => {
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [cornerIdx, setCornerIdx] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // OLED burn-in protection: gently shift overlay corner every 45s
  useEffect(() => {
    const shift = setInterval(() => {
      setCornerIdx((prev) => (prev + 1) % 4);
    }, 45000);
    return () => clearInterval(shift);
  }, []);

  // Cycle slides for images; videos stay for at least transitionSec or advance on end
  useEffect(() => {
    if (slides.length <= 1) return;
    const current = slides[index % slides.length];
    if (current?.mediaType === 'video') {
      const fallbackTimer = setTimeout(() => {
        setIndex((i) => (i + 1) % slides.length);
      }, Math.max(transitionSec, 30) * 1000);
      return () => clearTimeout(fallbackTimer);
    }
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, transitionSec * 1000);
    return () => clearInterval(timer);
  }, [slides, index, transitionSec]);

  // Wake on any key or click
  useEffect(() => {
    const handleWake = (e: KeyboardEvent) => {
      e.preventDefault();
      onExit();
    };
    window.addEventListener('keydown', handleWake);
    return () => window.removeEventListener('keydown', handleWake);
  }, [onExit]);

  const activeSlide = slides[index % Math.max(slides.length, 1)];
  const pad = (n: number) => String(n).padStart(2, '0');
  const jalali = getJalaliCalendarSummary(now, lang);

  const cornerClasses = [
    'bottom-10 start-12',
    'bottom-10 end-12',
    'top-10 end-12',
    'top-10 start-12',
  ][cornerIdx];

  return (
    <div
      onClick={onExit}
      className="fixed inset-0 z-50 bg-black overflow-hidden cursor-none select-none"
      role="dialog"
      aria-label="Screensaver"
    >
      {activeSlide ? (
        activeSlide.mediaType === 'video' ? (
          <video
            key={activeSlide.id}
            src={activeSlide.url}
            autoPlay
            muted
            playsInline
            loop={slides.length === 1}
            onEnded={() => {
              if (slides.length > 1) {
                setIndex((i) => (i + 1) % slides.length);
              }
            }}
            className="w-full h-full object-cover transition-opacity duration-1000"
          />
        ) : (
          <img
            key={activeSlide.id}
            src={activeSlide.url}
            alt={activeSlide.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover animate-ken-burns transition-opacity duration-1000"
          />
        )
      ) : null}

      {/* Measured contrast scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 pointer-events-none" />

      {showClock && (
        <div
          className={`absolute ${cornerClasses} transition-all duration-1000 pointer-events-none max-w-md`}
        >
          <div
            dir="ltr"
            className="text-6xl font-extralight tracking-tight font-display tabular-nums text-white drop-shadow-lg"
          >
            {pad(now.getHours())}:{pad(now.getMinutes())}
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-sm text-zinc-200/90">
            <span>
              {lang === 'fa' ? jalali.fullFormattedFa : jalali.gregorianFormatted}
            </span>
            {weather && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {weather.city} {weather.temperature}°C
                </span>
              </>
            )}
          </div>
          {activeSlide && (
            <div className="mt-1 text-xs text-zinc-400">
              {activeSlide.title} · {activeSlide.sourceLabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
