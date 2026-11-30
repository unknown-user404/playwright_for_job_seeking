const { navigateToUrl } = require('./pageChecks');
const { buildPageSignature, extractJobCards } = require('./jobCards');

// エン派遣の検索条件と、求人一覧を見つけるためのCSSセレクターです。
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
    // 一覧件数の表示とカードの数を確認し、読み込み完了前の取得を防ぎます。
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
  // 求人カードと一覧画面の件数情報を同時に読み取ります。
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
  // ページ番号が繰り返されたときに、同じページを取り続けないための記録です。
  const seenPages = new Set();
  let totalJobs = null;
  let pageSize = null;

  // 取得済みの総数と1ページあたりの件数から、次に取得するページがあるか判断します。
  for (let pageNumber = 1; totalJobs === null || (pageSize && (pageNumber - 1) * pageSize < totalJobs); pageNumber++) {
    await navigateToPage(page, pageNumber);
    const pageResult = await extractJobs(page);

    if (pageResult.total === null) {
      // 件数表示が無い画面を、正常な空の検索結果として扱わないようにします。
      throw new Error(`${config.name}の検索結果件数を確認できませんでした (page ${pageNumber})`);
    }

    if (totalJobs === null) {
      // 1ページ目で得た総数を、後続ページがあるかどうかの判定に使います。
      totalJobs = pageResult.total;
    } else if (pageResult.total !== totalJobs) {
      // 途中で検索結果件数が変わった場合は、ページ間の不整合を避けるため中止します。
      throw new Error(`${config.name}の取得中に検索結果件数が変わりました: ${totalJobs}件 -> ${pageResult.total}件`);
    }

    if (totalJobs === 0) {
      // サイトが明示的に0件と返した場合だけ、正常終了します。
      break;
    }

    if (pageResult.start === null || pageResult.end === null) {
      // 表示範囲が分からないと、ページの完全性を確認できません。
      throw new Error(`${config.name}の表示範囲を確認できませんでした (page ${pageNumber})`);
    }

    const currentPageSize = pageResult.end - pageResult.start + 1;
    if (pageSize === null) {
      // 1ページ目に表示された範囲から、サイトのページサイズを決めます。
      pageSize = currentPageSize;
    }

    // 表示範囲と実際のカード数を、検索総数から計算した期待値と照合します。
    const expectedStart = (pageNumber - 1) * pageSize + 1;
    const expectedEnd = Math.min(pageNumber * pageSize, totalJobs);
    const expectedCount = expectedEnd - expectedStart + 1;

    if (
      pageResult.start !== expectedStart
      || pageResult.end !== expectedEnd
      || pageResult.jobs.length !== expectedCount
    ) {
      // 想定した範囲と実際の表示・カード数が違う場合は、正常な取得として扱いません。
      throw new Error(
        `${config.name}のページ内容が期待値と一致しません (page ${pageNumber}, `
        + `表示範囲 ${pageResult.start}-${pageResult.end}, 求人 ${pageResult.jobs.length}件)`,
      );
    }

    const pageSignature = buildPageSignature(pageResult.jobs);

    if (seenPages.has(pageSignature)) {
      // 同じ求人ページが再表示された場合は、取得を続けず失敗として知らせます。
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
