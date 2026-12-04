import { expect, test } from "@playwright/test";

// 目的地へ（#91）。E2E では Google Maps を読み込まないので、地図の長押しは
// MapView のテスト（地図をモックしたもの）で確かめる。ここでは画面の切り替えを確かめる
const HERE = { latitude: 35.6895, longitude: 139.6917 };

test.beforeEach(async ({ page, context }) => {
  await page.route(/maps\.googleapis\.com/, (route) => route.abort());
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(HERE);
});

test("条件シートの一番上の行（「時間／距離」と同じ行）で「目的地へ」に切り替えると、目的地を選ぶまで「ルートを作る」を押せず案内が出る", async ({
  page,
}) => {
  await page.goto("/");
  const sheet = page.getByRole("region", { name: "散歩の条件" });
  const loop = sheet.getByRole("button", { name: "ぐるっと" });
  const toGoal = sheet.getByRole("button", { name: "目的地へ" });
  const generate = sheet.getByRole("button", { name: "ルートを作る" });
  await expect(loop).toHaveAttribute("aria-pressed", "true");
  // 「時間」と同じ一番上の行にあり、シートを高くしない
  const timeY = (await sheet
    .getByRole("button", { name: "時間" })
    .boundingBox())!.y;
  expect((await toGoal.boundingBox())!.y).toBe(timeY);
  expect((await toGoal.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(generate).toBeEnabled();

  await toGoal.click();
  await expect(toGoal).toHaveAttribute("aria-pressed", "true");
  await expect(generate).toBeDisabled();
  await expect(sheet).toContainText("地図を長押しして目的地を選んでください");

  // 「ぐるっと」に戻すと、今までどおり作れる
  await loop.click();
  await expect(generate).toBeEnabled();
  await expect(sheet).not.toContainText(
    "地図を長押しして目的地を選んでください",
  );
});

test("切り替えると兄貴が使い方を説明する。「目的地へ」は長押しの説明、「ぐるっと」は周回の説明（#110）", async ({
  page,
}) => {
  await page.goto("/");
  const sheet = page.getByRole("region", { name: "散歩の条件" });
  const line = page.getByTestId("aniki-line");
  await expect(line).toBeVisible();
  await sheet.getByRole("button", { name: "目的地へ" }).click();
  await expect(line).toHaveText(
    "行きたい場所を地図で長押ししてくれ。寄り道しながら連れてってやる",
  );
  await sheet.getByRole("button", { name: "ぐるっと" }).click();
  await expect(line).toHaveText("ぐるっと回って、ここに戻ってくる道を探すぞ");
});
