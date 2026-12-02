import { describe, expect, it, vi } from "vitest";
import {
  bearingBetween,
  detourWaypoint,
  findDestinationRoute,
  isArrived,
  type FetchRouteTo,
} from "./destination-route";
import { distanceBetween, MAX_ATTEMPTS, ROAD_FACTOR } from "./loop-route";
import type { LatLng } from "./start-point";

const START = { lat: 35.6895, lng: 139.6917 };
// 出発点から北へ約 1km
const GOAL = { lat: 35.6985, lng: 139.6917 };

/** 経由地をまっすぐ結んだ長さに、道の遠回り分を掛けた距離を返す、Routes API の代わり */
const fakeRoute: FetchRouteTo = async (origin, goal, waypoints) => {
  const points = [origin, ...waypoints, goal];
  let meters = 0;
  for (let i = 1; i < points.length; i++)
    meters += distanceBetween(points[i - 1], points[i]);
  return {
    distanceMeters: meters * ROAD_FACTOR,
    durationSeconds: 0,
    encodedPolyline: "",
  };
};

describe("寄り道の経由地", () => {
  it("出発点から目的地への線の横に、離して置く", () => {
    const waypoint = detourWaypoint(START, GOAL, 500, 0);
    // 北へ向かう線の右（東）に約 500m
    expect(waypoint.lng).toBeGreaterThan(START.lng);
    expect(waypoint.lat).toBeGreaterThan(START.lat);
    expect(waypoint.lat).toBeLessThan(GOAL.lat);
  });

  it("回転角が 180° 以上なら反対側（左）に置く", () => {
    expect(detourWaypoint(START, GOAL, 500, 270).lng).toBeLessThan(START.lng);
  });

  it("出発点から見た目的地の方角", () => {
    expect(bearingBetween(START, GOAL)).toBeCloseTo(0, 1);
    expect(
      bearingBetween(START, { lat: START.lat, lng: START.lng + 0.01 }),
    ).toBeCloseTo(90, 1);
  });
});

describe("目的地への寄り道ルート", () => {
  it("目標の ±10% に入る寄り道ルートを探す", async () => {
    const fetchRoute = vi.fn(fakeRoute);
    const result = await findDestinationRoute(START, GOAL, 3000, 0, fetchRoute);
    expect(result!.direct).toBe(false);
    expect(result!.withinTolerance).toBe(true);
    expect(result!.waypoints).toHaveLength(1);
    expect(result!.route.distanceMeters).toBeGreaterThan(2700);
    expect(result!.route.distanceMeters).toBeLessThan(3300);
    // 最初の1回はまっすぐ行くルート（経由地なし）
    expect(fetchRoute.mock.calls[0][2]).toEqual([]);
    expect(fetchRoute.mock.calls.length).toBeLessThanOrEqual(MAX_ATTEMPTS);
  });

  it("まっすぐ行くルートでも目標より長いときは、そのルートを返す", async () => {
    const fetchRoute = vi.fn(fakeRoute);
    // まっすぐでも約 1.3km。目標 1km より長い
    const result = await findDestinationRoute(START, GOAL, 1000, 0, fetchRoute);
    expect(result!.direct).toBe(true);
    expect(result!.waypoints).toEqual([]);
    expect(fetchRoute).toHaveBeenCalledTimes(1);
  });

  it("±10% に入らなければ、目標に一番近かった寄り道ルートを返す", async () => {
    // 寄り道すると、いつも目標の 2 倍になる
    const fetchRoute: FetchRouteTo = async (_o, _g, waypoints) => ({
      distanceMeters: waypoints.length === 0 ? 1300 : 6000,
      durationSeconds: 0,
      encodedPolyline: "",
    });
    const result = await findDestinationRoute(START, GOAL, 3000, 0, fetchRoute);
    expect(result!.direct).toBe(false);
    expect(result!.withinTolerance).toBe(false);
    expect(result!.route.distanceMeters).toBe(6000);
  });

  it("まっすぐ行くルートが取れなければ null", async () => {
    const result = await findDestinationRoute(
      START,
      GOAL,
      3000,
      0,
      async () => null,
    );
    expect(result).toBeNull();
  });

  it("寄り道ルートが1本も取れなければ、まっすぐ行くルートを返す", async () => {
    const fetchRoute: FetchRouteTo = async (o, g, waypoints: LatLng[]) =>
      waypoints.length === 0 ? fakeRoute(o, g, waypoints) : null;
    const result = await findDestinationRoute(START, GOAL, 3000, 0, fetchRoute);
    expect(result!.direct).toBe(true);
  });
});

describe("目的地に着いたか（#105）", () => {
  it("目的地から 30m 以内なら着いた", () => {
    // 北へ約 22m・約 33m
    expect(isArrived({ lat: GOAL.lat - 0.0002, lng: GOAL.lng }, GOAL)).toBe(
      true,
    );
    expect(isArrived({ lat: GOAL.lat - 0.0003, lng: GOAL.lng }, GOAL)).toBe(
      false,
    );
    expect(isArrived(GOAL, GOAL)).toBe(true);
  });
});
