/** 散歩の記録をスマホの中に保存するときのキー（#99）。サーバーには送らない */
export const WALKS_KEY = "oretsui:walks";

/** 保存する散歩の記録（#99） */
export type SavedWalk = {
  id: string;
  /** 終了した日時（ミリ秒） */
  endedAt: number;
  /** 経過時間（秒） */
  seconds: number;
  /** 歩いた距離（m） */
  meters: number;
  /** 散歩したときの体重で計算した消費カロリー。体重を入れていなければ null */
  kcal: number | null;
  /** 実際に歩いた道（encoded polyline）（#100）。道のない記録にはない */
  path?: string;
};

/** 回数・時間・距離・kcal の合計（#99） */
export type WalkTotal = {
  count: number;
  seconds: number;
  meters: number;
  kcal: number;
};

const isSavedWalk = (value: unknown): value is SavedWalk => {
  if (typeof value !== "object" || value === null) return false;
  const w = value as Record<string, unknown>;
  return (
    typeof w.id === "string" &&
    typeof w.endedAt === "number" &&
    typeof w.seconds === "number" &&
    typeof w.meters === "number" &&
    (w.kcal === null || typeof w.kcal === "number") &&
    (w.path === undefined || typeof w.path === "string")
  );
};

// 保存できない環境（プライベートブラウズなど）では、開いている間だけ使う
let fallback: SavedWalk[] = [];

/** 保存した記録を読み出す。保存していない・使えない・壊れているときは読めた分だけ */
export function loadWalks(): SavedWalk[] {
  try {
    const raw = localStorage.getItem(WALKS_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedWalk) : [];
  } catch {
    return fallback;
  }
}

function saveWalks(walks: SavedWalk[]): SavedWalk[] {
  try {
    localStorage.setItem(WALKS_KEY, JSON.stringify(walks));
  } catch {
    fallback = walks;
  }
  return walks;
}

/** 記録を1件足し、足したあとの記録を返す */
export function addWalk(walk: SavedWalk): SavedWalk[] {
  return saveWalks([...loadWalks(), walk]);
}

/** 記録を1件消し、消したあとの記録を返す */
export function removeWalk(id: string): SavedWalk[] {
  return saveWalks(loadWalks().filter((walk) => walk.id !== id));
}

/** その日を含む週の始まり（月曜日の 0 時） */
export function startOfWeek(date: Date): Date {
  const day = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - day);
}

/** その日を含む月の始まり（1日の 0 時） */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** from 以降の記録の合計。kcal は kcal のある記録だけを足す */
export function totalWalks(walks: SavedWalk[], from: Date): WalkTotal {
  return walks
    .filter((walk) => walk.endedAt >= from.getTime())
    .reduce(
      (total, walk) => ({
        count: total.count + 1,
        seconds: total.seconds + walk.seconds,
        meters: total.meters + walk.meters,
        kcal: total.kcal + (walk.kcal ?? 0),
      }),
      { count: 0, seconds: 0, meters: 0, kcal: 0 },
    );
}

/** 今月の記録を新しい順に並べる */
export function monthWalks(walks: SavedWalk[], now: Date): SavedWalk[] {
  const from = startOfMonth(now).getTime();
  return walks
    .filter((walk) => walk.endedAt >= from)
    .sort((a, b) => b.endedAt - a.endedAt);
}
