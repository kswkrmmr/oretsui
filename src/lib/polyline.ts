import type { LatLng } from "@/lib/start-point";

/**
 * Routes API が返すエンコード済みポリラインを、緯度・経度の列に戻す。
 * 各値は前の点との差を 1e5 倍して 5 ビットずつ文字にしたもの
 */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  const next = () => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

/**
 * 緯度・経度の列を、エンコード済みポリラインにする（decodePolyline の逆）。
 * 歩いた道を小さく保存するのに使う（#100）
 */
export function encodePolyline(points: LatLng[]): string {
  let encoded = "";
  let lat = 0;
  let lng = 0;

  const push = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      encoded += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    encoded += String.fromCharCode(v + 63);
  };

  for (const point of points) {
    const nextLat = Math.round(point.lat * 1e5);
    const nextLng = Math.round(point.lng * 1e5);
    push(nextLat - lat);
    push(nextLng - lng);
    lat = nextLat;
    lng = nextLng;
  }
  return encoded;
}
