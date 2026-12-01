import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addWalk,
  loadWalks,
  monthWalks,
  removeWalk,
  startOfMonth,
  startOfWeek,
  totalWalks,
  WALKS_KEY,
  type SavedWalk,
} from "./walk-history";

// Node 22 以降は組み込みの localStorage が jsdom のものより優先されるので、メモリ上のものに差し替える
function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const walk = (
  id: string,
  endedAt: Date,
  kcal: number | null = 100,
): SavedWalk => ({
  id,
  endedAt: endedAt.getTime(),
  seconds: 600,
  meters: 800,
  kcal,
});

describe("散歩の記録の保存", () => {
  it("保存していなければ空", () => {
    expect(loadWalks()).toEqual([]);
  });

  it("足した記録を読み出せる", () => {
    const first = walk("a", new Date(2026, 11, 1, 9));
    const second = walk("b", new Date(2026, 11, 2, 9), null);
    addWalk(first);
    expect(addWalk(second)).toEqual([first, second]);
    expect(loadWalks()).toEqual([first, second]);
    expect(JSON.parse(storage.getItem(WALKS_KEY)!)).toHaveLength(2);
  });

  it("1件だけ消せる", () => {
    addWalk(walk("a", new Date(2026, 11, 1)));
    addWalk(walk("b", new Date(2026, 11, 2)));
    expect(removeWalk("a").map((w) => w.id)).toEqual(["b"]);
    expect(loadWalks().map((w) => w.id)).toEqual(["b"]);
  });

  it("壊れた中身は読み飛ばす", () => {
    storage.setItem(WALKS_KEY, "{oops");
    expect(loadWalks()).toEqual([]);
    storage.setItem(
      WALKS_KEY,
      JSON.stringify([{ id: "x" }, walk("a", new Date(2026, 11, 1))]),
    );
    expect(loadWalks().map((w) => w.id)).toEqual(["a"]);
  });

  it("localStorage が使えないときも落ちない", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(loadWalks()).toEqual([]);
    const a = walk("a", new Date(2026, 11, 1));
    expect(addWalk(a)).toEqual([a]);
    expect(removeWalk("a")).toEqual([]);
  });
});

describe("今週・今月の合計", () => {
  // 2026/12/3 は木曜日
  const now = new Date(2026, 11, 3, 12);

  it("週は月曜始まり", () => {
    expect(startOfWeek(now)).toEqual(new Date(2026, 10, 30));
    // 日曜日はその週の最後の日
    expect(startOfWeek(new Date(2026, 11, 6, 23))).toEqual(
      new Date(2026, 10, 30),
    );
    expect(startOfWeek(new Date(2026, 10, 30, 0))).toEqual(
      new Date(2026, 10, 30),
    );
  });

  it("月は1日から", () => {
    expect(startOfMonth(now)).toEqual(new Date(2026, 11, 1));
  });

  it("期間内の回数・時間・距離・kcal を足す。kcal のない記録は kcal に入れない", () => {
    const walks = [
      walk("prev-week", new Date(2026, 10, 29, 18), 50),
      walk("mon", new Date(2026, 10, 30, 8), 100),
      walk("today", new Date(2026, 11, 3, 8), null),
    ];
    expect(totalWalks(walks, startOfWeek(now))).toEqual({
      count: 2,
      seconds: 1200,
      meters: 1600,
      kcal: 100,
    });
    expect(totalWalks(walks, startOfMonth(now))).toEqual({
      count: 1,
      seconds: 600,
      meters: 800,
      kcal: 0,
    });
  });

  it("今月の記録を新しい順に出す。先月より前は出さない", () => {
    const walks = [
      walk("last-month", new Date(2026, 10, 30)),
      walk("1st", new Date(2026, 11, 1)),
      walk("3rd", new Date(2026, 11, 3)),
      walk("2nd", new Date(2026, 11, 2)),
    ];
    expect(monthWalks(walks, now).map((w) => w.id)).toEqual([
      "3rd",
      "2nd",
      "1st",
    ]);
  });
});
