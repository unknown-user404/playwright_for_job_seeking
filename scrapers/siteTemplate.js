const { navigateToUrl } = require('./pageChecks');
const { buildPageSignature, extractJobCards } = require('./jobCards');

// 新しいサイト用のひな形です。実際に使う前に、サイトに合わせて値を変更します。
const config = {
  name: 'サイト名を設定',
  source: 'ドメイン名を設定',
  baseUrl: 'https://example.com/jobs?page=',
  selectors: {
    cards: '.job-card',
    title: '.job-title > a',
    companyLinks: [
      '.company a',
    ],
    companyFields: [
      '.company',
    ],
  },
};

async function navigateToPage(page, pageNumber) {
  const url = `${config.baseUrl}${pageNumber}`;
  await navigateToUrl(page, url, config.name, config.source);

  // SPAの場合は、ここにサイト固有の描画待ち処理を追加します。
}

async function extractJobs(page) {
  return extractJobCards(page, config.selectors);
}

async function scrape(page) {
  // 設定し忘れたひな形が実行対象に追加されても、誤ってexample.comへ接続しないようにします。
  if (
    config.name === 'サイト名を設定'
    || config.source === 'ドメイン名を設定'
    || config.baseUrl.includes('example.com')
  ) {
    throw new Error('scrapers/siteTemplate.js のサイト情報を設定してください。');
  }

  const jobs = [];
  // 同じページが繰り返されたときに、取得ループを止めるための記録です。
  const seenPages = new Set();

  // サイトごとのページ送り方法に合わせて、次のページを順番に取得します。
  for (let pageNumber = 1; ; pageNumber++) {
    await navigateToPage(page, pageNumber);
    const pageJobs = await extractJobs(page);

    if (pageJobs.length === 0) {
      // 求人が表示されないページを一覧の終端として扱います。
      break;
    }

    const pageSignature = buildPageSignature(pageJobs);

    if (seenPages.has(pageSignature)) {
      // 同じ内容が再表示された場合は、それ以降を取得せずに終了します。
      console.log(`${pageNumber}ページ目が既取得ページと同じ内容のため終了`);
      break;
    }

    seenPages.add(pageSignature);
    jobs.push(...pageJobs);
    console.log(`${pageNumber}ページ目：${pageJobs.length}件取得`);
  }

  return jobs;
}

module.exports = {
  name: config.name,
  source: config.source,
  scrape,
};
