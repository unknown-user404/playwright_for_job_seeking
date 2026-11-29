const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true, // ヘッドレスモードで起動
  });

  const page = await browser.newPage();

  const baseUrl = 'https://haken.en-japan.com/kanto/list_wish/?signup=0&apply=1&visit=0&subapply=&subvisit=0&PlaceType=99&mllist=00000000000000000000000000000000000000000000000000000000000000000000000002000000000000&KeywordList=react&pageNo=';

  const allJobs = [];

  for (let i = 1; i <= 10; i++) {
    await page.goto(`${baseUrl}${i}`);

    const jobs = await page.locator('#js_lumpForm h2.name > a').allInnerTexts();

    // 求人がなければ終了
    if (jobs.length === 0) {
      break;
    }

    allJobs.push(...jobs);

    console.log(`${i}ページ目：${jobs.length}件取得`);
  }

  console.log(allJobs.length + '件の求人を取得しました。');
  console.log(allJobs);

  await browser.close();
})();