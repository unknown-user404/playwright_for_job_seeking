// 遷移後のページが正常なサイト画面か確認します。
async function assertSuccessfulNavigation(page, response, sourceName, sourceHost, url) {
  // goto がレスポンスを返さない場合は、正常なページ取得と判断できません。
  if (!response) {
    throw new Error(`${sourceName}ページのレスポンスを確認できませんでした: ${url}`);
  }

  // 404やサーバーエラーなど、失敗したHTTPステータスを検出します。
  if (!response.ok()) {
    throw new Error(`${sourceName}ページの取得に失敗しました (HTTP ${response.status()}): ${url}`);
  }

  const currentUrl = new URL(page.url());
  // URLのパスとパスワード入力欄から、ログイン画面への転送を簡易判定します。
  const isLoginPath = /(?:^|\/)(?:login|signin|sign-in|auth)(?:\/|$)/i.test(currentUrl.pathname);
  const hasPasswordField = await page.locator('input[type="password"]').count() > 0;

  // 別ドメインへ移動した場合も、想定外の画面として扱います。
  if (currentUrl.hostname !== sourceHost || isLoginPath || hasPasswordField) {
    throw new Error(`${sourceName}がログイン画面または想定外のページに遷移しました: ${page.url()}`);
  }
}

// ページ遷移と共通チェックをまとめ、通信エラーにもサイト名とURLを付けて返します。
async function navigateToUrl(page, url, sourceName, sourceHost) {
  let response;
  try {
    response = await page.goto(url);
  } catch (error) {
    // Playwrightのエラーに、どのサイト・URLで起きたかを追加します。
    throw new Error(`${sourceName}ページへの遷移に失敗しました (${url}): ${error.message}`);
  }

  await assertSuccessfulNavigation(page, response, sourceName, sourceHost, url);
}

module.exports = {
  assertSuccessfulNavigation,
  navigateToUrl,
};
