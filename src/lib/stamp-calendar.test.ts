import { describe, expect, it } from "vitest";
import {
  addMonths,
  calendarDays,
  dayKey,
  isFirstWalkOfDay,
  stampedDays,
} from "./stamp-calendar";
import type { SavedWalk } from "./walk-history";

const walk = (id: string, endedAt: Date): SavedWalk => ({
  id,
  endedAt: endedAt.getTime(),
  seconds: 600,
  meters: 800,
  kcal: null,
});

describe("月のカレンダー", () => {
  it("月曜始まりで、1日の前と末日の後を空きマスで埋める", () => {
    // 2026年12月：1日は火曜、31日は木曜
    const days = calendarDays(2026, 11);
    expect(days).toHaveLength(35);
    expect(days[0]).toBeNull();
    expect(days[1]).toEqual(new Date(2026, 11, 1));
    expect(days[31]).toEqual(new Date(2026, 11, 31));
    expect(days.slice(32)).toEqual([null, null, null]);
  });

  it("1日が月曜なら前の空きマスはない", () => {
    // 2027年2月：1日は月曜、28日は日曜
    const days = calendarDays(2027, 1);
    expect(days).toHaveLength(28);
    expect(days[0]).toEqual(new Date(2027, 1, 1));
  });

  it("月を進める・戻す（年をまたぐ）", () => {
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({
      year: 2025,
      month: 11,
    });
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({
      year: 2027,
      month: 0,
    });
  });
});

describe("スタンプを押す日", () => {
  it("日付のキーはその日の年月日", () => {
    expect(dayKey(new Date(2026, 11, 3, 23, 59))).toBe("2026-12-03");
  });

  it("記録が1件でもある日", () => {
    const days = stampedDays([
      walk("a", new Date(2026, 11, 1, 9)),
      walk("b", new Date(2026, 11, 1, 18)),
      walk("c", new Date(2026, 10, 20, 9)),
    ]);
    expect([...days].sort()).toEqual(["2026-11-20", "2026-12-01"]);
  });

  it("その日最初の散歩かどうか", () => {
    const walks = [walk("a", new Date(2026, 11, 1, 9))];
    expect(isFirstWalkOfDay(walks, new Date(2026, 11, 1, 18))).toBe(false);
    expect(isFirstWalkOfDay(walks, new Date(2026, 11, 2, 9))).toBe(true);
  });
});
