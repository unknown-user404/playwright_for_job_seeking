const { assertSuccessfulNavigation } = require('./pageChecks');

const config = {
  name: 'キャリアIT',
  source: 'it-partners.type.jp',
  baseUrl: 'https://it-partners.type.jp/mypage/search/?numjobs=10&page=1&paytype=0&paymin=2200&jobtype=Option.U_037007,Option.U_037008,Option.U_037009,Option.U_037010,Option.U_037011,Option.U_037012,Option.U_037013,Option.U_037014,Option.U_040029,Option.U_037033&merit=Option.U_040084',
  originCompany: '株式会社キャリアデザインセンター',
  keywords: ['React', 'Vue', 'フロントエンド'],
  detailRequestDelayMs: 1000,
  pageSize: 10,
  selectors: {
    cards: '[class*="search_job_card_container__"]',
    title: '[class*="job-card_job_title__"]',
    url: 'a[href*="/mypage/job/"]',
    detailTitle: 'h1',
    detailContent: '[class*="_id__info_details__"], [class*="_id__extra_info_details__"]',
    companyLinks: [],
    companyFields: [],
  },
};

function buildPageUrl(pageNumber) {
  const url = new URL(config.baseUrl);
  url.searchParams.set('page', String(pageNumber));
  return url.toString();
}

async function navigateToUrl(page, url) {
  let response;
  try {
    response = await page.goto(url);
  } catch (error) {
    throw new Error(`${config.name}ページへの遷移に失敗しました (${url}): ${error.message}`);
  }

  await assertSuccessfulNavigation(page, response, config.name, config.source, url);
}

async function waitForSearchResults(page, pageNumber) {
  const url = buildPageUrl(pageNumber);
  try {
    await page.waitForFunction(({ cards, pageSize, pageNumber }) => {
      const text = document.body?.innerText || '';
      const results = text.match(/([\d,]+)\s*件の結果がありました/);
      if (!results) {
        return false;
      }

      const total = Number(results[1].replace(/,/g, ''));
      const expectedCount = Math.max(0, Math.min(pageSize, total - (pageNumber - 1) * pageSize));
      return document.querySelectorAll(cards).length >= expectedCount;
    }, {
      cards: config.selectors.cards,
      pageSize: config.pageSize,
      pageNumber,
    });
  } catch (error) {
    throw new Error(`${config.name}の検索結果が表示されませんでした (${url}): ${error.message}`);
  }
}

async function extractJobs(page) {
  const pageResult = await page.evaluate(selectors => {
    const text = document.body?.innerText || '';
    const results = text.match(/([\d,]+)\s*件の結果がありました/);

    const jobs = Array.from(document.querySelectorAll(selectors.cards))
      .map(card => {
        const titleElement = card.querySelector(selectors.title);
        const title = titleElement?.innerText.trim();
        const urlLink = card.querySelector(selectors.url);
        const companyLink = selectors.companyLinks
          .map(selector => card.querySelector(selector))
          .find(element => element);
        const companyField = companyLink || selectors.companyFields
          .map(selector => card.querySelector(selector))
          .find(element => element);
        const origin_company = companyField?.innerText.trim() || null;

        return title
          ? { title, origin_company, url: urlLink?.href || null }
          : null;
      })
      .filter(job => job !== null);

    return {
      jobs,
      total: results ? Number(results[1].replace(/,/g, '')) : null,
    };
  }, config.selectors);

  return {
    ...pageResult,
    jobs: pageResult.jobs.map(job => ({
      ...job,
      origin_company: config.originCompany || job.origin_company,
    })),
  };
}

async function extractDetailText(page, job) {
  if (!job.url) {
    throw new Error(`CDC求人の詳細ページURLを取得できませんでした: ${job.title}`);
  }

  await page.waitForTimeout(config.detailRequestDelayMs);
  await navigateToUrl(page, job.url);

  try {
    await page.locator(config.selectors.detailContent).first().waitFor({ state: 'attached' });
  } catch (error) {
    throw new Error(`CDC求人の詳細本文を取得できませんでした: ${job.title} (${job.url}): ${error.message}`);
  }

  return page.evaluate(selectors => {
    const title = document.querySelector(selectors.detailTitle)?.innerText || '';
    const details = Array.from(document.querySelectorAll(selectors.detailContent))
      .map(element => element.innerText);

    return [title, ...details].join('\n');
  }, config.selectors);
}

async function scrape(page) {
  const jobs = [];
  const seenPages = new Set();
  let totalJobs = null;

  for (let pageNumber = 1; totalJobs === null || (pageNumber - 1) * config.pageSize < totalJobs; pageNumber++) {
    const pageUrl = buildPageUrl(pageNumber);
    await navigateToUrl(page, pageUrl);
    await waitForSearchResults(page, pageNumber);
    const pageResult = await extractJobs(page);

    if (pageResult.total === null) {
      throw new Error(`${config.name}の検索結果件数を確認できませんでした (page ${pageNumber})`);
    }

    if (totalJobs === null) {
      totalJobs = pageResult.total;
    } else if (pageResult.total !== totalJobs) {
      throw new Error(`${config.name}の取得中に検索結果件数が変わりました: ${totalJobs}件 -> ${pageResult.total}件`);
    }

    if (totalJobs === 0) {
      break;
    }

    const expectedCount = Math.min(config.pageSize, totalJobs - (pageNumber - 1) * config.pageSize);
    if (pageResult.jobs.length !== expectedCount) {
      throw new Error(
        `${config.name}のページ内容が期待値と一致しません (page ${pageNumber}, `
        + `求人 ${pageResult.jobs.length}件, 期待 ${expectedCount}件)`,
      );
    }

    const pageSignature = pageResult.jobs
      .map(job => job.url || `${job.title}\u0000${job.origin_company || ''}`)
      .join('\n');

    if (seenPages.has(pageSignature)) {
      throw new Error(`${config.name}の${pageNumber}ページ目が既取得ページと重複しています`);
    }

    seenPages.add(pageSignature);

    let matchedCount = 0;
    for (const job of pageResult.jobs) {
      const detailText = await extractDetailText(page, job);
      const normalizedText = detailText.toLowerCase();
      const matchesKeyword = config.keywords.some(keyword =>
        normalizedText.includes(keyword.toLowerCase())
      );

      if (matchesKeyword) {
        jobs.push(job);
        matchedCount++;
      }
    }

    console.log(`${pageNumber}ページ目：${pageResult.jobs.length}件中${matchedCount}件がキーワードに該当`);
  }

  return jobs;
}

module.exports = {
  name: config.name,
  source: config.source,
  scrape,
};
