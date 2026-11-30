const { navigateToUrl } = require('./pageChecks');
const { buildPageSignature, extractJobCards } = require('./jobCards');

const config = {
  name: 'エン派遣',
  source: 'haken.en-japan.com',
  baseUrl: 'https://haken.en-japan.com/kanto/list_wish/?signup=0&apply=1&visit=0&subapply=&subvisit=0&PlaceType=99&mllist=00000000000000000000000000000000000000000000000000000000000000000000000002000000000000&KeywordList=react&pageNo=',
  selectors: {
    cards: '#js_lumpForm .serachListUnit',
    title: 'h2.name > a',
    companyLinks: [
      '.company dd > a',
      '.companyminimumPtn dd > a',
    ],
    companyFields: [
      '.company dd',
      '.companyminimumPtn dd',
    ],
  },
};

async function navigateToPage(page, pageNumber) {
  const url = `${config.baseUrl}${pageNumber}`;
  await navigateToUrl(page, url, config.name, config.source);

  try {
    await page.waitForFunction(cardsSelector => {
      const text = document.body?.innerText || '';
      const range = text.match(/([\d,]+)\s*件中\s*([\d,]+)\s*～\s*([\d,]+)\s*件を表示中/);
      if (range) {
        const expectedCount = Number(range[3].replace(/,/g, '')) - Number(range[2].replace(/,/g, '')) + 1;
        return document.querySelectorAll(cardsSelector).length >= expectedCount;
      }

      const total = text.match(/([\d,]+)\s*件中/);
      return total && Number(total[1].replace(/,/g, '')) === 0;
    }, config.selectors.cards);
  } catch (error) {
    throw new Error(`${config.name}の検索結果が表示されませんでした (${url}): ${error.message}`);
  }
}

async function extractJobs(page) {
  const [jobs, pageInfo] = await Promise.all([
    extractJobCards(page, config.selectors),
    page.evaluate(() => {
      const text = document.body?.innerText || '';
      const range = text.match(/([\d,]+)\s*件中\s*([\d,]+)\s*～\s*([\d,]+)\s*件を表示中/);
      const total = text.match(/([\d,]+)\s*件中/);

      return {
        total: total ? Number(total[1].replace(/,/g, '')) : null,
        start: range ? Number(range[2].replace(/,/g, '')) : null,
        end: range ? Number(range[3].replace(/,/g, '')) : null,
      };
    }),
  ]);

  return { jobs, ...pageInfo };
}

async function scrape(page) {
  const jobs = [];
  const seenPages = new Set();
  let totalJobs = null;
  let pageSize = null;

  for (let pageNumber = 1; totalJobs === null || (pageSize && (pageNumber - 1) * pageSize < totalJobs); pageNumber++) {
    await navigateToPage(page, pageNumber);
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

    if (pageResult.start === null || pageResult.end === null) {
      throw new Error(`${config.name}の表示範囲を確認できませんでした (page ${pageNumber})`);
    }

    const currentPageSize = pageResult.end - pageResult.start + 1;
    if (pageSize === null) {
      pageSize = currentPageSize;
    }

    const expectedStart = (pageNumber - 1) * pageSize + 1;
    const expectedEnd = Math.min(pageNumber * pageSize, totalJobs);
    const expectedCount = expectedEnd - expectedStart + 1;

    if (
      pageResult.start !== expectedStart
      || pageResult.end !== expectedEnd
      || pageResult.jobs.length !== expectedCount
    ) {
      throw new Error(
        `${config.name}のページ内容が期待値と一致しません (page ${pageNumber}, `
        + `表示範囲 ${pageResult.start}-${pageResult.end}, 求人 ${pageResult.jobs.length}件)`,
      );
    }

    const pageSignature = buildPageSignature(pageResult.jobs);

    if (seenPages.has(pageSignature)) {
      throw new Error(`${config.name}の${pageNumber}ページ目が既取得ページと重複しています`);
    }

    seenPages.add(pageSignature);
    jobs.push(...pageResult.jobs);
    console.log(`${pageNumber}ページ目：${pageResult.jobs.length}件取得`);
  }

  return jobs;
}

module.exports = {
  name: config.name,
  source: config.source,
  scrape,
};
