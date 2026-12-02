import {
  destination,
  distanceBetween,
  isWithinTolerance,
  MAX_ATTEMPTS,
  ROAD_FACTOR,
  type LoopRoute,
  type RouteResult,
} from "@/lib/loop-route";
import type { LatLng } from "@/lib/start-point";

/** origin から destination まで、経由地を回る片道のルートを取得する（#91）。取れなければ null */
export type FetchRouteTo = (
  origin: LatLng,
  destination: LatLng,
  waypoints: LatLng[],
) => Promise<RouteResult | null>;

/** 目的地へのルート。direct は、寄り道せずまっすぐ行くルートか（#91） */
export type DestinationRoute = LoopRoute & { direct: boolean };

/** 寄り道の経由地を、線からこれより近くには置かない（m）。0 だと離し方を直せないため */
const MIN_OFFSET_M = 50;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** a から見た b の方角（度、北が 0 で時計回り） */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLng = toRadians(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

/**
 * 寄り道の経由地。出発点と目的地を結ぶ線の途中から、横へ offset（m）離した点。
 * 回転角 rotation（度）で、右か左か（180° 未満なら右）と、線のどのあたりか（3〜7割）を変える
 */
export function detourWaypoint(
  start: LatLng,
  goal: LatLng,
  offset: number,
  rotation: number,
): LatLng {
  const angle = ((rotation % 360) + 360) % 360;
  const bearing = bearingBetween(start, goal);
  const along = 0.3 + 0.4 * ((angle % 180) / 180);
  const base = destination(
    start,
    bearing,
    distanceBetween(start, goal) * along,
  );
  return destination(base, bearing + (angle < 180 ? 90 : -90), offset);
}

/** 経由地を線の真ん中に置くとみて、目標の長さになる離し方（m）を見積もる */
function initialOffset(straight: number, targetMeters: number): number {
  const half = targetMeters / (2 * ROAD_FACTOR);
  return Math.max(
    MIN_OFFSET_M,
    Math.sqrt(Math.max(0, half ** 2 - (straight / 2) ** 2)),
  );
}

/**
 * 目標の長さに近い、目的地への寄り道ルートを探す（#91）。
 * まずまっすぐ行くルートを取り、それでも目標より長ければそれを返す。
 * 短ければ経由地の離し方を調整して ±10% に入るまで試す（まっすぐ行くルートと合わせて最大 MAX_ATTEMPTS 回）。
 * 入らなければ目標に一番近かった寄り道ルート、1本も取れなければまっすぐ行くルートを返す
 */
export async function findDestinationRoute(
  start: LatLng,
  goal: LatLng,
  targetMeters: number,
  rotation: number,
  fetchRoute: FetchRouteTo,
): Promise<DestinationRoute | null> {
  const directRoute = await fetchRoute(start, goal, []);
  if (!directRoute || directRoute.distanceMeters <= 0) return null;
  const direct: DestinationRoute = {
    route: directRoute,
    waypoints: [],
    withinTolerance: isWithinTolerance(
      targetMeters,
      directRoute.distanceMeters,
    ),
    direct: true,
  };
  if (directRoute.distanceMeters >= targetMeters) return direct;

  let offset = initialOffset(distanceBetween(start, goal), targetMeters);
  let best: DestinationRoute | null = null;
  for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt++) {
    const waypoints = [detourWaypoint(start, goal, offset, rotation)];
    const route = await fetchRoute(start, goal, waypoints);
    if (!route || route.distanceMeters <= 0) break;
    const withinTolerance = isWithinTolerance(
      targetMeters,
      route.distanceMeters,
    );
    const candidate = { route, waypoints, withinTolerance, direct: false };
    if (withinTolerance) return candidate;
    if (
      !best ||
      Math.abs(route.distanceMeters - targetMeters) <
        Math.abs(best.route.distanceMeters - targetMeters)
    ) {
      best = candidate;
    }
    // 寄り道で増やしたい分と、実際に増えた分の比で、離し方を直す
    const wanted = targetMeters - directRoute.distanceMeters;
    const added = route.distanceMeters - directRoute.distanceMeters;
    offset = Math.max(
      MIN_OFFSET_M,
      added > 0 ? offset * (wanted / added) : offset * 2,
    );
  }
  return best ?? direct;
}

/** 目的地からこの距離（m）以内に入ったら、着いたとみなす（#105） */
export const ARRIVE_M = 30;

/** 目的地に着いたか（#105） */
export function isArrived(position: LatLng, goal: LatLng): boolean {
  return distanceBetween(position, goal) <= ARRIVE_M;
}
