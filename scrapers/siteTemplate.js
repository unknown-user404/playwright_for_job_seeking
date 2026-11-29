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
  await page.goto(`${config.baseUrl}${pageNumber}`);

  // SPAの場合は、ここにサイト固有の描画待ち処理を追加します。
}

async function extractJobs(page) {
  return page.evaluate(selectors => {
    return Array.from(document.querySelectorAll(selectors.cards))
      .map(card => {
        const titleLink = card.querySelector(selectors.title);
        const title = titleLink?.innerText.trim();
        const companyLink = selectors.companyLinks
          .map(selector => card.querySelector(selector))
          .find(element => element);
        const companyField = companyLink || selectors.companyFields
          .map(selector => card.querySelector(selector))
          .find(element => element);
        const origin_company = companyField?.innerText.trim() || null;

        return title
          ? { title, origin_company, url: titleLink.href || null }
          : null;
      })
      .filter(job => job !== null);
  }, config.selectors);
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

    const pageSignature = pageJobs
      .map(job => job.url || `${job.title}\u0000${job.origin_company || ''}`)
      .join('\n');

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
