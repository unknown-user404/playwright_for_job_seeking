async function extractJobCards(page, selectors, originCompany = null) {
  return page.evaluate(({ selectors, originCompany }) => {
    return Array.from(document.querySelectorAll(selectors.cards))
      .map(card => {
        const titleElement = card.querySelector(selectors.title);
        const title = titleElement?.innerText.trim();
        const urlElement = selectors.url
          ? card.querySelector(selectors.url)
          : titleElement;
        const companyLink = selectors.companyLinks
          .map(selector => card.querySelector(selector))
          .find(element => element);
        const companyField = companyLink || selectors.companyFields
          .map(selector => card.querySelector(selector))
          .find(element => element);

        return title
          ? {
            title,
            origin_company: originCompany || companyField?.innerText.trim() || null,
            url: urlElement?.href || null,
          }
          : null;
      })
      .filter(job => job !== null);
  }, { selectors, originCompany });
}

function buildPageSignature(jobs) {
  return jobs
    .map(job => job.url || `${job.title}\u0000${job.origin_company || ''}`)
    .join('\n');
}

module.exports = {
  buildPageSignature,
  extractJobCards,
};
