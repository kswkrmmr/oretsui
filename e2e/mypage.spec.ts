import { expect, test, type Page } from "@playwright/test";
import { finishWalk, moveDuringWalk, setWeight, startWalk } from "./helpers";

// マイページと散歩の記録（#99）
const HERE = { latitude: 35.6895, longitude: 139.6917 };
// 出発点から北へ約445m、東へ約452m、出発点へ戻る三角形（全長 約1.5km）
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
// 2026/12/3（木）10時。週は 11/30（月）から
const NOW = new Date(2026, 11, 3, 10);

const openMyPage = (page: Page) =>
  page.getByRole("button", { name: "マイページ" }).click();
const myPage = (page: Page) => page.getByRole("region", { name: "マイページ" });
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

test("左上の「マイページ」で開き、記録がないと「まだ記録がありません」、「閉じる」で戻る", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "マイページ" });
  const box = await button.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.x).toBeLessThan(80);
  expect(box!.y).toBeLessThan(80);

  await openMyPage(page);
  await expect(myPage(page)).toBeVisible();
  await expect(myPage(page)).toContainText("まだ記録がありません");
  await expect(page.getByTestId("total-week")).toContainText("0回");
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect(myPage(page)).toHaveCount(0);
});

test("マイページを開いている間はアプリ名の札が出ず、「閉じる」で地図に戻るとまた出る（#109）", async ({
  page,
}) => {
  await page.goto("/");
  const title = page.getByRole("heading", { name: "俺についてこい" });
  await expect(title).toBeVisible();
  await openMyPage(page);
  await expect(myPage(page)).toBeVisible();
  await expect(title).toHaveCount(0);
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect(title).toBeVisible();
});

test("左上のボタンに「記録」の文字が見え、アプリ名の札と重ならず、押すとマイページが開く（#117）", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "マイページ" });
  await expect(button.getByText("記録", { exact: true })).toBeVisible();
  const box = (await button.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  const title = (await page
    .getByRole("heading", { name: "俺についてこい" })
    .boundingBox())!;
  const overlaps =
    box.x < title.x + title.width &&
    title.x < box.x + box.width &&
    box.y < title.y + title.height &&
    title.y < box.y + box.height;
  expect(overlaps).toBe(false);
  await button.click();
  await expect(myPage(page)).toBeVisible();
});

test("体重の欄はマイページにあり、条件のシートにはない", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "散歩の条件" }).getByLabel("体重"),
  ).toHaveCount(0);
  await openMyPage(page);
  await expect(myPage(page).getByLabel("体重")).toBeVisible();
});

test("散歩中はボタンが出ず、終了すると記録が1件増えて、今週・今月の合計に入る", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await setWeight(page, "60");
  await page.getByRole("button", { name: "ルートを作る" }).click();
  await startWalk(page);
  await expect(page.getByRole("button", { name: "マイページ" })).toHaveCount(0);
  await moveDuringWalk(page, context, NORTH_222M);
  await page.clock.runFor(120_000);
  await finishWalk(page);

  await openMyPage(page);
  await expect(items(page)).toHaveCount(1);
  await expect(items(page)).toContainText("12/3（木）10:02");
  await expect(items(page)).toContainText("2分・222 m・約 10 kcal");
  await expect(page.getByTestId("total-week")).toContainText("1回");
  await expect(page.getByTestId("total-month")).toContainText("10 kcal");

  // 開き直しても残っている
  await page.reload();
  await openMyPage(page);
  await expect(items(page)).toHaveCount(1);
});

test("体重を入れていない散歩の kcal は「—」", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ルートを作る" }).click();
  await startWalk(page);
  await finishWalk(page);
  await openMyPage(page);
  await expect(items(page)).toContainText("0 m・—");
});

test("途中で帰った散歩は、行きと帰りを合わせた1件になる", async ({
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

  await openMyPage(page);
  await expect(items(page)).toHaveCount(1);
  await expect(items(page)).toContainText("445 m");
});

test("「消す」で確認が出て、「やめる」なら残り、「消す」なら消えて合計も変わる", async ({
  page,
}) => {
  const walks = [
    {
      id: "a",
      endedAt: new Date(2026, 11, 1, 9).getTime(),
      seconds: 600,
      meters: 800,
      kcal: 30,
    },
    {
      id: "b",
      endedAt: new Date(2026, 11, 2, 9).getTime(),
      seconds: 900,
      meters: 1200,
      kcal: null,
    },
    // 先月の記録は一覧にも合計にも出ない
    {
      id: "c",
      endedAt: new Date(2026, 10, 20, 9).getTime(),
      seconds: 600,
      meters: 800,
      kcal: 30,
    },
  ];
  await page.addInitScript((saved) => {
    localStorage.setItem("oretsui:walks", JSON.stringify(saved));
  }, walks);
  await page.goto("/");
  await openMyPage(page);
  await expect(items(page)).toHaveCount(2);
  await expect(items(page).first()).toContainText("12/2（水）");
  await expect(page.getByTestId("total-month")).toContainText("2回");

  const first = items(page).first();
  await first.getByRole("button", { name: "消す" }).click();
  await expect(first).toContainText("この記録を消しますか？");
  await first.getByRole("button", { name: "やめる" }).click();
  await expect(items(page)).toHaveCount(2);

  await first.getByRole("button", { name: "消す" }).click();
  await first.getByRole("button", { name: "消す" }).click();
  await expect(items(page)).toHaveCount(1);
  await expect(items(page)).toContainText("12/1（火）");
  await expect(page.getByTestId("total-month")).toContainText("1回");
  await expect(page.getByTestId("total-month")).toContainText("30 kcal");
});
