import { distanceBetween } from "@/lib/loop-route";
import { decodePolyline, encodePolyline } from "@/lib/polyline";
import type { LatLng } from "@/lib/start-point";
import type { SavedWalk } from "@/lib/walk-history";

/** 歩いた道の点を残す間隔（m）。これより近い点は捨てて、保存する量を減らす（#100） */
export const TRACK_MIN_M = 10;

/** 届いた現在地を歩いた道に足す。前に残した点から 10m 未満なら捨てる */
export function appendTrackPoint(track: LatLng[], point: LatLng): LatLng[] {
  const last = track.at(-1);
  if (last && distanceBetween(last, point) < TRACK_MIN_M) return track;
  return [...track, point];
}

/** 保存する形（encoded polyline）にする。点が2つ未満なら道なしとして保存しない */
export function trackToSaved(track: LatLng[]): string | undefined {
  return track.length < 2 ? undefined : encodePolyline(track);
}

/** 記録に保存した歩いた道。道がない記録は null */
export function savedRoad(walk: SavedWalk): LatLng[] | null {
  if (!walk.path) return null;
  const road = decodePolyline(walk.path);
  return road.length < 2 ? null : road;
}
