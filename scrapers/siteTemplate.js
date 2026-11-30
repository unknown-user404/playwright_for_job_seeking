const { navigateToUrl } = require('./pageChecks');
const { buildPageSignature, extractJobCards } = require('./jobCards');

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
  if (
    config.name === 'サイト名を設定'
    || config.source === 'ドメイン名を設定'
    || config.baseUrl.includes('example.com')
  ) {
    throw new Error('scrapers/siteTemplate.js のサイト情報を設定してください。');
  }

  const jobs = [];
  const seenPages = new Set();

  for (let pageNumber = 1; ; pageNumber++) {
    await navigateToPage(page, pageNumber);
    const pageJobs = await extractJobs(page);

    if (pageJobs.length === 0) {
      break;
    }

    const pageSignature = buildPageSignature(pageJobs);

    if (seenPages.has(pageSignature)) {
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
