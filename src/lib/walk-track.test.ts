import { describe, expect, it } from "vitest";
import { appendTrackPoint, savedRoad, trackToSaved } from "./walk-track";
import type { SavedWalk } from "./walk-history";

const HERE = { lat: 35.6895, lng: 139.6917 };
// 北へ約 5.6m・約 11m・約 22m
const NORTH_5M = { lat: 35.68955, lng: 139.6917 };
const NORTH_11M = { lat: 35.6896, lng: 139.6917 };
const NORTH_22M = { lat: 35.6897, lng: 139.6917 };

describe("歩いた道の間引き", () => {
  it("最初の点は必ず残す", () => {
    expect(appendTrackPoint([], HERE)).toEqual([HERE]);
  });

  it("前に残した点から 10m 未満の点は捨てる", () => {
    const track = appendTrackPoint([HERE], NORTH_5M);
    expect(track).toEqual([HERE]);
  });

  it("前に残した点から 10m 以上離れたら残す（捨てた点ではなく残した点から測る）", () => {
    let track = [HERE];
    track = appendTrackPoint(track, NORTH_5M);
    track = appendTrackPoint(track, NORTH_11M);
    track = appendTrackPoint(track, NORTH_22M);
    expect(track).toEqual([HERE, NORTH_11M, NORTH_22M]);
  });
});

describe("歩いた道の保存", () => {
  it("2点以上あれば encoded polyline にし、戻すと同じ道になる", () => {
    const encoded = trackToSaved([HERE, NORTH_22M]);
    expect(encoded).toEqual(expect.any(String));
    const walk: SavedWalk = {
      id: "a",
      endedAt: 0,
      seconds: 60,
      meters: 22,
      kcal: null,
      path: encoded,
    };
    expect(savedRoad(walk)).toEqual([HERE, NORTH_22M]);
  });

  it("点が2つ未満なら保存しない", () => {
    expect(trackToSaved([])).toBeUndefined();
    expect(trackToSaved([HERE])).toBeUndefined();
  });

  it("道を保存していない記録（#100 より前など）は道なし", () => {
    const walk: SavedWalk = {
      id: "a",
      endedAt: 0,
      seconds: 60,
      meters: 0,
      kcal: null,
    };
    expect(savedRoad(walk)).toBeNull();
  });
});
