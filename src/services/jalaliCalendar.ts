export interface JalaliDayCell {
  day: number;
  dayFormatted: string;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface JalaliDateSummary {
  year: string;
  monthName: string;
  dayFormatted: string;
  weekdayName: string;
  fullFormattedFa: string;
  gregorianFormatted: string;
  gridDays: JalaliDayCell[];
}

const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const ENGLISH_WEEKDAYS_SHORT = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function getPersianParts(date: Date) {
  const fmt = new Intl.DateTimeFormat('en-US-u-ca-persian', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const parts = fmt.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value || 1405);
  const month = Number(parts.find((p) => p.type === 'month')?.value || 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || 1);
  return { year, month, day };
}

export function getWeekdayLabels(lang: 'fa' | 'en'): string[] {
  return lang === 'fa' ? PERSIAN_WEEKDAYS_SHORT : ENGLISH_WEEKDAYS_SHORT;
}

export function getJalaliCalendarSummary(
  now: Date,
  lang: 'fa' | 'en'
): JalaliDateSummary {
  const locale = lang === 'fa' ? 'fa-IR' : 'en-US';
  const persianLocale = lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-persian';

  const monthName = new Intl.DateTimeFormat(persianLocale, {
    month: 'long',
  }).format(now);

  const year = new Intl.DateTimeFormat(persianLocale, {
    year: 'numeric',
  }).format(now);

  const dayFormatted = new Intl.DateTimeFormat(persianLocale, {
    day: 'numeric',
  }).format(now);

  const weekdayName = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
  }).format(now);

  const fullFormattedFa = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const gregorianFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  // Build current Persian month grid
  const { month: targetMonth, day: todayDay } = getPersianParts(now);

  // Find day 1 of this Persian month by stepping back (todayDay - 1) days
  const firstOfMonth = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - (todayDay - 1),
    12,
    0,
    0
  );

  // Saturday = 0 in Iranian week (JS getDay(): Sat=6, Sun=0..Fri=5)
  const startOffset = (firstOfMonth.getDay() + 1) % 7;
  const gridDays: JalaliDayCell[] = [];

  for (let i = 0; i < 35; i++) {
    const cellDate = new Date(
      firstOfMonth.getFullYear(),
      firstOfMonth.getMonth(),
      firstOfMonth.getDate() + (i - startOffset),
      12,
      0,
      0
    );
    const parts = getPersianParts(cellDate);
    const isCurrentMonth = parts.month === targetMonth;
    const isToday = isCurrentMonth && parts.day === todayDay;
    const formatted = new Intl.NumberFormat(
      lang === 'fa' ? 'fa-IR' : 'en-US',
      { useGrouping: false }
    ).format(parts.day);

    gridDays.push({
      day: parts.day,
      dayFormatted: formatted,
      isCurrentMonth,
      isToday,
    });
  }

  return {
    year,
    monthName,
    dayFormatted,
    weekdayName,
    fullFormattedFa,
    gregorianFormatted,
    gridDays,
  };
}
