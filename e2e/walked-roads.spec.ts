import { expect, test, type Page } from "@playwright/test";
import { decodePolyline, encodePolyline } from "../src/lib/polyline";
import { moveDuringWalk, finishWalk, startWalk } from "./helpers";

// 歩いた道の記録とコレクション（#100）
const HERE = { latitude: 35.6895, longitude: 139.6917 };
const LOOP_ROUTE = {
  distanceMeters: 1500,
  durationSeconds: 1200,
  encodedPolyline: "kryxEcprsY_X??g^~Wf^",
  waypoints: [],
  withinTolerance: true,
};
// 北へ約 222m の地点と、そこから南へまっすぐ出発点に戻る帰り道（約 222m）
const NORTH_222M = { latitude: 35.6915, longitude: 139.6917 };
const HOME_ROUTE = {
  distanceMeters: 222,
  durationSeconds: 170,
  encodedPolyline: "{~yxEcprsYnK?",
};
// 2026/12/3（木）10時
const NOW = new Date(2026, 11, 3, 10);

const ROAD_A = encodePolyline([
  { lat: 35.6895, lng: 139.6917 },
  { lat: 35.6915, lng: 139.6917 },
]);
const ROAD_B = encodePolyline([
  { lat: 35.6895, lng: 139.6917 },
  { lat: 35.6895, lng: 139.6937 },
]);
const WALKS = [
  {
    id: "a",
    endedAt: new Date(2026, 11, 1, 9).getTime(),
    seconds: 600,
    meters: 800,
    kcal: null,
    path: ROAD_A,
  },
  // 道のない記録（#100 より前など）
  {
    id: "b",
    endedAt: new Date(2026, 11, 2, 9).getTime(),
    seconds: 900,
    meters: 1200,
    kcal: null,
  },
  // 先月の記録も、重ねた地図には入る
  {
    id: "c",
    endedAt: new Date(2026, 10, 20, 9).getTime(),
    seconds: 600,
    meters: 1000,
    kcal: null,
    path: ROAD_B,
  },
];

const openMyPage = (page: Page) =>
  page.getByRole("button", { name: "マイページ" }).click();
const roadsView = (page: Page) => page.getByTestId("walked-roads");
const items = (page: Page) => page.getByTestId("walk-history-item");

test.beforeEach(async ({ page, context }) => {
  await page.clock.install({ time: NOW });
  // テストで本物の Google Maps を読み込まない
  await page.route(/maps\.googleapis\.com/, (route) => route.abort());
  await page.route("**/api/route", (route) =>
    route.fulfill({ json: LOOP_ROUTE }),
  );
  await page.route("**/api/return", (route) =>
    route.fulfill({ json: HOME_ROUTE }),
  );
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(HERE);
});

test("散歩を終えると、行きと帰りの両方の歩いた道が記録に入る", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ルートを作る" }).click();
  await startWalk(page);
  await moveDuringWalk(page, context, NORTH_222M);
  await page.getByRole("button", { name: "終了" }).click();
  await page.getByRole("button", { name: "出発点まで帰る" }).click();
  await expect(page.getByTestId("walk-progress")).toContainText("帰り道の残り");
  await moveDuringWalk(page, context, HERE);
  await finishWalk(page);

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("oretsui:walks") ?? "[]"),
  );
  expect(saved).toHaveLength(1);
  // 出発点 → 北へ 222m（行き）→ 出発点（帰り）
  expect(decodePolyline(saved[0].path)).toEqual([
    { lat: HERE.latitude, lng: HERE.longitude },
    { lat: NORTH_222M.latitude, lng: NORTH_222M.longitude },
    { lat: HERE.latitude, lng: HERE.longitude },
  ]);

  await openMyPage(page);
  await items(page).getByRole("button", { name: /12\/3/ }).click();
  await expect(roadsView(page)).toHaveAttribute("data-road-count", "1");
});

test.describe("記録があるとき", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((saved) => {
      localStorage.setItem("oretsui:walks", JSON.stringify(saved));
    }, WALKS);
    await page.goto("/");
    await openMyPage(page);
  });

  test("「歩いた道を見る」で全部の道と「これまで ○回・合計 ○ km」が出て、「戻る」でマイページに戻る", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "歩いた道を見る" });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await button.click();
    await expect(roadsView(page)).toBeVisible();
    await expect(roadsView(page)).toHaveAttribute("data-road-count", "2");
    await expect(page.getByTestId("walked-roads-title")).toHaveText(
      "これまで 3回・合計 3.0 km",
    );
    await page.getByRole("button", { name: "戻る", exact: true }).click();
    await expect(roadsView(page)).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "マイページ" }),
    ).toBeVisible();
  });

  test("歩いた道の地図を開いている間はアプリ名の札が出ず、「これまで ○回・合計 ○ km」が隠れない（#109）", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "歩いた道を見る" }).click();
    await expect(roadsView(page)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "俺についてこい" }),
    ).toHaveCount(0);
    // 札が描かれないので、見出しの上に重なるものはない
    await expect(page.getByTestId("walked-roads-title")).toBeVisible();
  });

  test("一覧の行をタップすると、その回の道だけが出る。道のない行はタップできない", async ({
    page,
  }) => {
    // 新しい順：12/2（道なし）、12/1（道あり）
    await expect(items(page)).toHaveCount(2);
    await expect(items(page).nth(0).getByRole("button")).toHaveText(["消す"]);
    await items(page).nth(1).getByRole("button", { name: /12\/1/ }).click();
    await expect(roadsView(page)).toHaveAttribute("data-road-count", "1");
    await expect(page.getByTestId("walked-roads-title")).toHaveText(
      "12/1（火）9:00 10分・800 m",
    );
    await page.getByRole("button", { name: "戻る", exact: true }).click();
    await expect(roadsView(page)).toHaveCount(0);
  });
});

test("道がないときは「まだ歩いた道がありません」と出る", async ({ page }) => {
  await page.goto("/");
  await openMyPage(page);
  await page.getByRole("button", { name: "歩いた道を見る" }).click();
  await expect(roadsView(page)).toContainText("まだ歩いた道がありません");
  await expect(page.getByTestId("walked-roads-title")).toHaveText(
    "これまで 0回・合計 0 m",
  );
});
