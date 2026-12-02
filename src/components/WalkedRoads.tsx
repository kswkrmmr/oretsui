"use client";

import { Map, useMap } from "@vis.gl/react-google-maps";
import { useEffect, useMemo } from "react";
import { formatDistance, formatDuration, formatWalkDate } from "@/lib/format";
import { MAP_ID, MAP_OPTIONS } from "@/lib/map-config";
import type { LatLng } from "@/lib/start-point";
import { totalWalks, type SavedWalk } from "@/lib/walk-history";
import { savedRoad } from "@/lib/walk-track";

type Props = {
  walks: SavedWalk[];
  /** 1回分だけを見るときの記録。null なら、これまでの全部の道を重ねる */
  selected: SavedWalk | null;
  onBack: () => void;
};

/** 歩いた道を全画面の地図で見る（#100）。Google Maps の APIProvider の中に置く */
export function WalkedRoads({ walks, selected, onBack }: Props) {
  // 描き直すたびに地図を合わせ直さないよう、記録が変わったときだけ作り直す
  const roads = useMemo(
    () =>
      (selected ? [selected] : walks)
        .map(savedRoad)
        .filter((road): road is LatLng[] => road !== null),
    [walks, selected],
  );
  const total = totalWalks(walks, new Date(0));

  return (
    <section
      aria-label="歩いた道"
      data-testid="walked-roads"
      data-road-count={roads.length}
      className="fixed inset-0 z-30 flex h-dvh flex-col bg-white text-neutral-900"
    >
      <div className="flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 rounded-lg border border-neutral-300 px-4 text-sm font-bold text-neutral-700 active:bg-neutral-100"
        >
          戻る
        </button>
        <p
          data-testid="walked-roads-title"
          className="min-w-0 flex-1 text-sm font-bold"
        >
          {selected
            ? `${formatWalkDate(selected.endedAt)} ${formatDuration(selected.seconds)}・${formatDistance(selected.meters)}`
            : `これまで ${total.count}回・合計 ${formatDistance(total.meters)}`}
        </p>
      </div>
      <div className="relative flex-1">
        <Map
          {...MAP_OPTIONS}
          id="walked-roads"
          mapId={MAP_ID}
          className="h-full w-full"
        >
          <RoadLines roads={roads} />
        </Map>
        {roads.length === 0 && (
          <p className="absolute inset-x-4 top-4 rounded-lg bg-white/90 px-3 py-2 text-center text-sm shadow">
            まだ歩いた道がありません
          </p>
        )}
      </div>
    </section>
  );
}

/** 歩いた道を同じ色の半透明の線で重ねて描き、全部が収まるように地図を合わせる */
function RoadLines({ roads }: { roads: LatLng[][] }) {
  const map = useMap();
  useEffect(() => {
    if (!map || roads.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    // 何度も歩いた道ほど線が重なって濃く見える
    const lines = roads.map((road) => {
      for (const point of road) bounds.extend(point);
      return new google.maps.Polyline({
        path: road,
        map,
        strokeColor: "#16a34a",
        strokeOpacity: 0.35,
        strokeWeight: 6,
      });
    });
    map.fitBounds(bounds, 32);
    return () => {
      for (const line of lines) line.setMap(null);
    };
  }, [map, roads]);
  return null;
}
