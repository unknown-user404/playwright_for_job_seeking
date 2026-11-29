const baseUrl = 'https://haken.en-japan.com/kanto/list_wish/?signup=0&apply=1&visit=0&subapply=&subvisit=0&PlaceType=99&mllist=00000000000000000000000000000000000000000000000000000000000000000000000002000000000000&KeywordList=react&pageNo=';

async function scrape(page) {
  const jobs = [];
  const seenPages = new Set();

  for (let pageNumber = 1; ; pageNumber++) {
    await page.goto(`${baseUrl}${pageNumber}`);

    const pageJobs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('#js_lumpForm .serachListUnit'))
        .map(card => {
          const titleLink = card.querySelector('h2.name > a');
          const title = titleLink?.innerText.trim();
          const companyLink = card.querySelector('.company dd > a')
            || card.querySelector('.companyminimumPtn dd > a');
          const origin_company = (companyLink?.innerText || '').trim() || null;

          return title
            ? { title, origin_company, url: titleLink.href }
            : null;
        })
        .filter(job => job !== null);
    });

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
  name: 'エン派遣',
  source: 'haken.en-japan.com',
  scrape,
};
