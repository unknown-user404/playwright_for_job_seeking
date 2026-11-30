// 一覧ページから求人カードを読み取り、サイト共通のデータ形式にそろえます。
async function extractJobCards(page, selectors, originCompany = null) {
  // evaluate 内の処理はブラウザー側で実行されるため、必要な設定を引数として渡します。
  return page.evaluate(({ selectors, originCompany }) => {
    return Array.from(document.querySelectorAll(selectors.cards))
      .map(card => {
        const titleElement = card.querySelector(selectors.title);
        const title = titleElement?.innerText.trim();
        // URL専用セレクターが無いサイトでは、タイトルのリンク先を使います。
        const urlElement = selectors.url
          ? card.querySelector(selectors.url)
          : titleElement;
        const companyLink = selectors.companyLinks
          .map(selector => card.querySelector(selector))
          .find(element => element);
        const companyField = companyLink || selectors.companyFields
          .map(selector => card.querySelector(selector))
          .find(element => element);

        // タイトルがない要素は求人カードではないと判断して除外します。
        return title
          ? {
            title,
            // サイト全体で共通の企業名が設定されている場合は、カードの値より優先します。
            origin_company: originCompany || companyField?.innerText.trim() || null,
            url: urlElement?.href || null,
          }
          : null;
      })
      .filter(job => job !== null);
  }, { selectors, originCompany });
}

// 取得済みページの重複判定に使う文字列を作ります。
function buildPageSignature(jobs) {
  return jobs
    // URLがない求人は、タイトルと企業名の組み合わせを代わりの識別子にします。
    .map(job => job.url || `${job.title}\u0000${job.origin_company || ''}`)
    .join('\n');
}

module.exports = {
  buildPageSignature,
  extractJobCards,
};
