import { findDestinationRoute } from "@/lib/destination-route";
import { distanceBetween, findLoopRoute } from "@/lib/loop-route";
import { computeWalkingRoute, computeWalkingRouteVia } from "@/lib/routes-api";
import type { LatLng } from "@/lib/start-point";

type RouteRequest = {
  start: LatLng;
  meters: number;
  rotation?: number;
  /** 目的地（#91）。あれば、出発点に戻らず目的地へ向かう寄り道ルートを作る */
  destination?: LatLng;
};

/** 目標距離の上限（m）。遠い経由地で何度も API を呼んで料金がかさまないようにする */
const MAX_METERS = 20_000;

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** リクエストの中身を確かめる。不正なら null */
function parseRequest(body: unknown): RouteRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const { start, meters, rotation, destination } = body as Record<
    string,
    unknown
  >;
  const startPoint = parseLatLng(start);
  if (!startPoint) return null;
  if (!isNumber(meters) || meters <= 0 || meters > MAX_METERS) return null;
  if (rotation !== undefined && !isNumber(rotation)) return null;
  if (destination === undefined) return { start: startPoint, meters, rotation };
  const goal = parseLatLng(destination);
  // 目的地が遠すぎると、まっすぐ行くだけで上限をこえる
  if (!goal || distanceBetween(startPoint, goal) > MAX_METERS) return null;
  return { start: startPoint, meters, rotation, destination: goal };
}

/** 緯度・経度を確かめる。不正なら null */
function parseLatLng(value: unknown): LatLng | null {
  if (typeof value !== "object" || value === null) return null;
  const { lat, lng } = value as Record<string, unknown>;
  if (!isNumber(lat) || Math.abs(lat) > 90) return null;
  if (!isNumber(lng) || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

const error = (message: string, status: number) =>
  Response.json({ error: message }, { status });

/** 出発点に戻ってくる、目標距離に近い散歩ルートを作る */
export async function POST(request: Request) {
  const input = parseRequest(await request.json().catch(() => null));
  if (!input) return error("リクエストの内容が正しくありません", 400);

  const apiKey = process.env.GOOGLE_ROUTES_API_KEY;
  if (!apiKey) return error("ルート検索のキーが設定されていません", 500);

  // 回転角を指定されなければ、毎回違うルートになるようランダムに決める
  const rotation = input.rotation ?? Math.random() * 360;
  try {
    const result = input.destination
      ? await findDestinationRoute(
          input.start,
          input.destination,
          input.meters,
          rotation,
          (from, to, waypoints) =>
            computeWalkingRouteVia(apiKey, from, to, waypoints),
        )
      : await findLoopRoute(
          input.start,
          input.meters,
          rotation,
          (start, waypoints) => computeWalkingRoute(apiKey, start, waypoints),
        );
    if (!result) return error("ルートが見つかりませんでした", 502);
    return Response.json({
      ...result.route,
      waypoints: result.waypoints,
      withinTolerance: result.withinTolerance,
      // 寄り道せずまっすぐ行くルートか（#91）。周回では常に false
      direct: "direct" in result && result.direct,
    });
  } catch (e) {
    console.error(e);
    return error("ルート検索に失敗しました", 502);
  }
}
