const { navigateToUrl } = require('./pageChecks');
const { buildPageSignature, extractJobCards } = require('./jobCards');

// このサイト固有の設定をまとめます。画面の変更時は、まずURLやCSSセレクターを確認します。
const config = {
  name: 'キャリアIT',
  source: 'it-partners.type.jp',
  baseUrl: 'https://it-partners.type.jp/mypage/search/?numjobs=10&page=1&paytype=0&paymin=2200&jobtype=Option.U_037007,Option.U_037008,Option.U_037009,Option.U_037010,Option.U_037011,Option.U_037012,Option.U_037013,Option.U_037014,Option.U_040029,Option.U_037033&merit=Option.U_040084',
  // このサイトでは掲載会社名が共通なので、すべての求人に同じ値を設定します。
  originCompany: '株式会社キャリアデザインセンター',
  // 詳細本文にいずれかの語が含まれる求人だけを取得結果に残します。
  keywords: ['React', 'Vue', 'フロントエンド'],
  // 詳細ページへ連続アクセスしないための待ち時間（ミリ秒）です。
  detailRequestDelayMs: 1000,
  // このサイトの検索一覧は1ページあたり10件です。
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
  // URL全体を文字列連結せず、page だけを安全に差し替えます。
  url.searchParams.set('page', String(pageNumber));
  return url.toString();
}

// 検索結果の件数表示と求人カードがそろうまで待ちます。SPAで描画が遅れても空結果と誤認しません。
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
  // 求人カードの読み取りと、画面に表示された検索総数の読み取りを並行して行います。
  const [jobs, pageInfo] = await Promise.all([
    extractJobCards(page, config.selectors, config.originCompany),
    page.evaluate(() => {
      const text = document.body?.innerText || '';
      const results = text.match(/([\d,]+)\s*件の結果がありました/);

      return {
        total: results ? Number(results[1].replace(/,/g, '')) : null,
      };
    }),
  ]);

  return { jobs, ...pageInfo };
}

async function extractDetailText(page, job) {
  // 詳細URLが無い求人は確認できないため、ここでエラーにします。
  if (!job.url) {
    throw new Error(`CDC求人の詳細ページURLを取得できませんでした: ${job.title}`);
  }

  // サイトへの連続アクセスを避けてから詳細ページを開きます。
  await page.waitForTimeout(config.detailRequestDelayMs);
  await navigateToUrl(page, job.url, config.name, config.source);

  try {
    // 詳細ページの本文がDOMに現れるまで待ちます。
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
  // 同じ一覧ページを繰り返し取得して無限に続く場合を検出します。
  const seenPages = new Set();
  let totalJobs = null;

  // 検索結果の総数を基準に、最後のページまで順番に取得します。
  for (let pageNumber = 1; totalJobs === null || (pageNumber - 1) * config.pageSize < totalJobs; pageNumber++) {
    const pageUrl = buildPageUrl(pageNumber);
    await navigateToUrl(page, pageUrl, config.name, config.source);
    await waitForSearchResults(page, pageNumber);
    const pageResult = await extractJobs(page);

    if (pageResult.total === null) {
      // 検索結果画面でない場合などを、正常な0件として扱わないための確認です。
      throw new Error(`${config.name}の検索結果件数を確認できませんでした (page ${pageNumber})`);
    }

    if (totalJobs === null) {
      // 1ページ目で分かった総数を、後続ページの終了判定に使います。
      totalJobs = pageResult.total;
    } else if (pageResult.total !== totalJobs) {
      // 取得中に掲載件数が変わった場合は、ページ間でデータが不整合になり得るため中止します。
      throw new Error(`${config.name}の取得中に検索結果件数が変わりました: ${totalJobs}件 -> ${pageResult.total}件`);
    }

    if (totalJobs === 0) {
      // サイトが明示的に0件と返した場合だけ、正常終了します。
      break;
    }

    // 最終ページは10件未満の場合があるため、総数からこのページの期待件数を計算します。
    const expectedCount = Math.min(config.pageSize, totalJobs - (pageNumber - 1) * config.pageSize);
    if (pageResult.jobs.length !== expectedCount) {
      // 画面に出た件数とカード数が合わなければ、取りこぼしの可能性があるため中止します。
      throw new Error(
        `${config.name}のページ内容が期待値と一致しません (page ${pageNumber}, `
        + `求人 ${pageResult.jobs.length}件, 期待 ${expectedCount}件)`,
      );
    }

    const pageSignature = buildPageSignature(pageResult.jobs);

    if (seenPages.has(pageSignature)) {
      // ページ番号が変わっても同じ求人が返る場合は、取りこぼしを避けるため失敗とします。
      throw new Error(`${config.name}の${pageNumber}ページ目が既取得ページと重複しています`);
    }

    seenPages.add(pageSignature);

    let matchedCount = 0;
    for (const job of pageResult.jobs) {
      // 詳細本文に対象キーワードが含まれる求人だけを最終結果に加えます。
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
