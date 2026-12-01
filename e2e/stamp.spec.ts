import { expect, test, type Page } from "@playwright/test";
import { finishWalk, startWalk } from "./helpers";

// 散歩した日のスタンプ（#90）
const HERE = { latitude: 35.6895, longitude: 139.6917 };
const LOOP_ROUTE = {
  distanceMeters: 1500,
  durationSeconds: 1200,
  encodedPolyline: "kryxEcprsY_X??g^~Wf^",
  waypoints: [],
  withinTolerance: true,
};
// 2026/12/3（木）10時
const NOW = new Date(2026, 11, 3, 10);
// 12/1、先月の 11/20、先々月の 10/15 に散歩した記録
const WALKS = [
  {
    id: "oct15",
    endedAt: new Date(2026, 9, 15, 9).getTime(),
    seconds: 600,
    meters: 800,
    kcal: null,
  },
  {
    id: "dec1",
    endedAt: new Date(2026, 11, 1, 9).getTime(),
    seconds: 600,
    meters: 800,
    kcal: null,
  },
  {
    id: "nov20",
    endedAt: new Date(2026, 10, 20, 9).getTime(),
    seconds: 600,
    meters: 800,
    kcal: null,
  },
];

const openMyPage = (page: Page) =>
  page.getByRole("button", { name: "マイページ" }).click();
const calendar = (page: Page) => page.getByTestId("stamp-calendar");
const stamps = (page: Page) =>
  calendar(page).getByRole("img", { name: "散歩した日" });
const day = (page: Page, date: string) =>
  calendar(page).locator(`[data-date="${date}"]`);

test.beforeEach(async ({ page, context }) => {
  await page.clock.install({ time: NOW });
  // テストで本物の Google Maps を読み込まない
  await page.route(/maps\.googleapis\.com/, (route) => route.abort());
  await page.route("**/api/route", (route) =>
    route.fulfill({ json: LOOP_ROUTE }),
  );
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(HERE);
});

test.describe("記録があるとき", () => {
  test.beforeEach(async ({ page }) => {
    // 最初に開いたときだけ記録を入れる（再読み込みで元に戻さない）
    await page.addInitScript((saved) => {
      if (!localStorage.getItem("oretsui:walks"))
        localStorage.setItem("oretsui:walks", JSON.stringify(saved));
    }, WALKS);
    await page.goto("/");
    await openMyPage(page);
  });

  test("体重の下・合計の上にカレンダーが出て、記録がある日にだけスタンプがある", async ({
    page,
  }) => {
    const weightY = (await page.getByLabel("体重").boundingBox())!.y;
    const calendarY = (await calendar(page).boundingBox())!.y;
    const totalY = (await page.getByTestId("total-week").boundingBox())!.y;
    expect(weightY).toBeLessThan(calendarY);
    expect(calendarY).toBeLessThan(totalY);

    await expect(calendar(page)).toContainText("2026年12月");
    await expect(stamps(page)).toHaveCount(1);
    await expect(
      day(page, "2026-12-01").getByRole("img", { name: "散歩した日" }),
    ).toBeVisible();
    await expect(day(page, "2026-12-03").getByRole("img")).toHaveCount(0);
  });

  test("「‹ 前の月」で先月より前のスタンプも見え、「次の月 ›」は今月より先に進めない", async ({
    page,
  }) => {
    const previous = page.getByRole("button", { name: "‹ 前の月" });
    const next = page.getByRole("button", { name: "次の月 ›" });
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(calendar(page)).toContainText("2026年11月");
    await expect(
      day(page, "2026-11-20").getByRole("img", { name: "散歩した日" }),
    ).toBeVisible();
    // 先月より前（#99 の一覧・合計には出ない記録）もスタンプで見られる
    await previous.click();
    await expect(calendar(page)).toContainText("2026年10月");
    await expect(stamps(page)).toHaveCount(1);
    await expect(
      day(page, "2026-10-15").getByRole("img", { name: "散歩した日" }),
    ).toBeVisible();
    await expect(next).toBeEnabled();
    await next.click();
    await next.click();
    await expect(calendar(page)).toContainText("2026年12月");
    await expect(next).toBeDisabled();
  });

  test("記録を消してその日が 0 件になると、スタンプも消える", async ({
    page,
  }) => {
    const item = page.getByTestId("walk-history-item");
    await item.getByRole("button", { name: "消す" }).click();
    await item.getByRole("button", { name: "消す" }).click();
    await expect(stamps(page)).toHaveCount(0);
  });
});

test("その日最初の散歩を終えたときだけ「今日のスタンプを押したぞ」が出る", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ルートを作る" }).click();
  await startWalk(page);
  await finishWalk(page);
  await expect(page.getByTestId("stamp-notice")).toHaveText(
    "今日のスタンプを押したぞ",
  );

  // 同じ日の2回目は出さない
  await startWalk(page);
  await finishWalk(page);
  await expect(page.getByTestId("walk-summary")).toBeVisible();
  await expect(page.getByTestId("stamp-notice")).toHaveCount(0);

  await openMyPage(page);
  await expect(
    day(page, "2026-12-03").getByRole("img", { name: "散歩した日" }),
  ).toBeVisible();
});
