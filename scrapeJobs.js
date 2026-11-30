const { chromium } = require('playwright');
const enJapan = require('./scrapers/enJapan');
const cdc = require('./scrapers/cdc');

// 実行するサイトをここに登録します。サイトごとの処理は各スクレイパーに分けています。
const scrapers = [
  enJapan,
  cdc,
];

// サイトごとの値を、保存時に使う共通の求人データ形式へそろえます。
function normalizeJob(job, source) {
  return {
    title: job.title.trim(),
    // 空文字は未取得として扱い、JSONには null を入れます。
    origin_company: job.origin_company?.trim() || null,
    source,
    url: job.url || null,
  };
}

async function scrapeJobs() {
  // headless: true はブラウザー画面を出さず、裏側で実行する設定です。
  const browser = await chromium.launch({ headless: true });

  try {
    const allJobs = [];

    // サイトを1つずつ処理します。失敗した場合は全体を失敗として呼び出し元へ返します。
    for (const scraper of scrapers) {
      const page = await browser.newPage();
      const siteJobs = await scraper.scrape(page);

      allJobs.push(...siteJobs.map(job => normalizeJob(job, scraper.source)));
      console.log(`${scraper.name}：${siteJobs.length}件取得`);

      // 次のサイトに進む前に、現在のサイト用ページを閉じます。
      await page.close();
    }

    return allJobs;
  } finally {
    // 成功・失敗どちらの場合も、起動したブラウザーを閉じます。
    await browser.close();
  }
}

// 実行の入口から呼び出せるように関数を公開します。
module.exports = scrapeJobs;
