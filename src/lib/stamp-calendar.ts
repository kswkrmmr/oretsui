import type { SavedWalk } from "@/lib/walk-history";

/** カレンダーで見ている月（month は 0 始まり）（#90） */
export type YearMonth = { year: number; month: number };

/** 月のカレンダーのマス。月曜始まりで、1日の前と末日の後は空きマス（null） */
export function calendarDays(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0).getDate();
  const before = (first.getDay() + 6) % 7;
  const days: (Date | null)[] = Array.from({ length: before }, () => null);
  for (let day = 1; day <= lastDay; day++)
    days.push(new Date(year, month, day));
  while (days.length % 7 !== 0) days.push(null);
  return days;
}

/** 月を n か月進める（マイナスなら戻す） */
export function addMonths({ year, month }: YearMonth, n: number): YearMonth {
  const d = new Date(year, month + n, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** 日付のキー（「2026-12-03」）。その日の記録をまとめるのに使う */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** スタンプを押す日（記録が1件でもある日）のキー */
export function stampedDays(walks: SavedWalk[]): Set<string> {
  return new Set(walks.map((walk) => dayKey(new Date(walk.endedAt))));
}

/** その日最初の散歩か（まだその日の記録がないか） */
export function isFirstWalkOfDay(walks: SavedWalk[], endedAt: Date): boolean {
  return !stampedDays(walks).has(dayKey(endedAt));
}
