"use client";

import Image from "next/image";
import { useState } from "react";
import {
  addMonths,
  calendarDays,
  dayKey,
  stampedDays,
  type YearMonth,
} from "@/lib/stamp-calendar";
import type { SavedWalk } from "@/lib/walk-history";

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];

/** 散歩した日に兄貴のスタンプを押す、月のカレンダー（#90） */
export function StampCalendar({ walks }: { walks: SavedWalk[] }) {
  const today = new Date();
  const thisMonth: YearMonth = {
    year: today.getFullYear(),
    month: today.getMonth(),
  };
  const [shown, setShown] = useState(thisMonth);
  const isThisMonth =
    shown.year === thisMonth.year && shown.month === thisMonth.month;
  const stamped = stampedDays(walks);
  const todayKey = dayKey(today);

  return (
    <div data-testid="stamp-calendar" className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShown(addMonths(shown, -1))}
          className="min-h-11 rounded-lg px-3 text-sm font-bold text-neutral-700 active:bg-neutral-100"
        >
          ‹ 前の月
        </button>
        <p className="font-bold">
          {shown.year}年{shown.month + 1}月
        </p>
        {/* 未来の月には進めない */}
        <button
          type="button"
          disabled={isThisMonth}
          onClick={() => setShown(addMonths(shown, 1))}
          className="min-h-11 rounded-lg px-3 text-sm font-bold text-neutral-700 active:bg-neutral-100 disabled:text-neutral-300"
        >
          次の月 ›
        </button>
      </div>
      <div className="mt-1 grid grid-cols-7 text-center text-xs text-neutral-600">
        {WEEKDAYS.map((day) => (
          <p key={day}>{day}</p>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {calendarDays(shown.year, shown.month).map((date, i) => {
          if (!date) return <div key={i} />;
          const key = dayKey(date);
          return (
            <div
              key={key}
              data-testid="calendar-day"
              data-date={key}
              className={`flex aspect-square flex-col items-center justify-center rounded-lg text-xs ${
                key === todayKey ? "border-2 border-green-600" : ""
              }`}
            >
              {date.getDate()}
              {stamped.has(key) && (
                <Image
                  src="/aniki/smile.png"
                  alt="散歩した日"
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-full object-cover"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
