async function assertSuccessfulNavigation(page, response, sourceName, sourceHost, url) {
  if (!response) {
    throw new Error(`${sourceName}ページのレスポンスを確認できませんでした: ${url}`);
  }

  if (!response.ok()) {
    throw new Error(`${sourceName}ページの取得に失敗しました (HTTP ${response.status()}): ${url}`);
  }

  const currentUrl = new URL(page.url());
  const isLoginPath = /(?:^|\/)(?:login|signin|sign-in|auth)(?:\/|$)/i.test(currentUrl.pathname);
  const hasPasswordField = await page.locator('input[type="password"]').count() > 0;

  if (currentUrl.hostname !== sourceHost || isLoginPath || hasPasswordField) {
    throw new Error(`${sourceName}がログイン画面または想定外のページに遷移しました: ${page.url()}`);
  }
}

async function navigateToUrl(page, url, sourceName, sourceHost) {
  let response;
  try {
    response = await page.goto(url);
  } catch (error) {
    throw new Error(`${sourceName}ページへの遷移に失敗しました (${url}): ${error.message}`);
  }

  await assertSuccessfulNavigation(page, response, sourceName, sourceHost, url);
}

module.exports = {
  assertSuccessfulNavigation,
  navigateToUrl,
};
