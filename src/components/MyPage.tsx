"use client";

import { useState } from "react";
import { StampCalendar } from "@/components/StampCalendar";
import { savedRoad } from "@/lib/walk-track";
import { formatDistance, formatDuration, formatWalkDate } from "@/lib/format";
import {
  monthWalks,
  startOfMonth,
  startOfWeek,
  totalWalks,
  type SavedWalk,
  type WalkTotal,
} from "@/lib/walk-history";

type Props = {
  /** 体重の入力（#89）。消費カロリーの計算に使う。任意 */
  weightInput: string;
  onWeightChange: (input: string) => void;
  walks: SavedWalk[];
  onRemove: (id: string) => void;
  onClose: () => void;
  /** 歩いた道を地図で見る（#100）。null なら全部の道、記録を渡せばその回の道 */
  onShowRoads: (walk: SavedWalk | null) => void;
};

/** マイページ（#99）。体重の登録と、散歩の記録の振り返り */
export function MyPage({
  weightInput,
  onWeightChange,
  walks,
  onRemove,
  onClose,
  onShowRoads,
}: Props) {
  const now = new Date();
  const list = monthWalks(walks, now);
  // 「消す」を押して、確認を出している記録
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <section
      aria-label="マイページ"
      className="fixed inset-0 z-20 h-dvh overflow-y-auto bg-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-neutral-900"
    >
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-bold">マイページ</h1>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-lg border border-neutral-300 px-4 text-sm font-bold text-neutral-700 active:bg-neutral-100"
        >
          閉じる
        </button>
      </div>

      {/* 体重は任意。消費カロリーの計算に使う（#89） */}
      <label className="mt-4 flex items-center gap-2 text-sm">
        体重
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={3}
          value={weightInput}
          onChange={(event) => onWeightChange(event.target.value)}
          placeholder="任意"
          className="min-h-11 w-20 rounded-lg border border-neutral-300 px-2 text-right text-base"
        />
        kg
      </label>
      <p className="mt-1 text-xs text-neutral-600">
        消費カロリーの計算に使います。この端末の中にだけ保存します
      </p>

      {/* 体重の下、合計の上に、散歩した日のスタンプ（#90） */}
      <StampCalendar walks={walks} />

      <div className="mt-4 grid grid-cols-2 gap-2">
        <TotalCard
          testId="total-week"
          title="今週"
          total={totalWalks(walks, startOfWeek(now))}
        />
        <TotalCard
          testId="total-month"
          title="今月"
          total={totalWalks(walks, startOfMonth(now))}
        />
      </div>

      {/* これまで歩いた道を全部重ねた地図（#100） */}
      <button
        type="button"
        onClick={() => onShowRoads(null)}
        className="mt-4 min-h-12 w-full rounded-xl bg-green-600 font-bold text-white active:bg-green-700"
      >
        歩いた道を見る
      </button>

      <h2 className="mt-6 text-sm font-bold text-neutral-600">今月の記録</h2>
      {list.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-600">まだ記録がありません</p>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-200 rounded-xl border border-neutral-200">
          {list.map((walk) => (
            <li key={walk.id} data-testid="walk-history-item" className="p-3">
              <div className="flex items-center gap-3">
                {/* 道のある記録は、タップするとその回の道を地図で見られる（#100） */}
                {savedRoad(walk) ? (
                  <button
                    type="button"
                    onClick={() => onShowRoads(walk)}
                    className="min-h-11 min-w-0 flex-1 rounded-lg text-left text-sm active:bg-neutral-100"
                  >
                    <WalkSummary walk={walk} />
                  </button>
                ) : (
                  <div className="min-w-0 flex-1 text-sm">
                    <WalkSummary walk={walk} />
                  </div>
                )}
                {confirming !== walk.id && (
                  <button
                    type="button"
                    onClick={() => setConfirming(walk.id)}
                    className="min-h-11 rounded-lg border border-neutral-300 px-3 text-sm font-bold text-neutral-700 active:bg-neutral-100"
                  >
                    消す
                  </button>
                )}
              </div>
              {confirming === walk.id && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2">
                  <p className="w-full text-sm">この記録を消しますか？</p>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    className="min-h-11 flex-1 rounded-lg border border-neutral-300 bg-white text-sm font-bold text-neutral-700"
                  >
                    やめる
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirming(null);
                      onRemove(walk.id);
                    }}
                    className="min-h-11 flex-1 rounded-lg bg-red-600 text-sm font-bold text-white active:bg-red-700"
                  >
                    消す
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 一覧の1行の中身：日時と、時間・距離・kcal */
function WalkSummary({ walk }: { walk: SavedWalk }) {
  return (
    <>
      <span className="block font-bold">{formatWalkDate(walk.endedAt)}</span>
      <span className="block">
        {formatDuration(walk.seconds)}・{formatDistance(walk.meters)}・
        {walk.kcal === null ? "—" : `約 ${walk.kcal} kcal`}
      </span>
    </>
  );
}

/** 今週・今月の合計 */
function TotalCard({
  testId,
  title,
  total,
}: {
  testId: string;
  title: string;
  total: WalkTotal;
}) {
  return (
    <div
      data-testid={testId}
      className="rounded-xl border border-neutral-200 p-3 text-sm"
    >
      <p className="font-bold text-neutral-600">{title}</p>
      <p>{total.count}回</p>
      <p>{total.count === 0 ? "0分" : formatDuration(total.seconds)}</p>
      <p>{formatDistance(total.meters)}</p>
      <p>{total.kcal} kcal</p>
    </div>
  );
}
