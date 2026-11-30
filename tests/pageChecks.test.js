const assert = require('node:assert/strict');
const test = require('node:test');
const {
  assertSuccessfulNavigation,
  navigateToUrl,
} = require('../scrapers/pageChecks');

// PlaywrightのPageのうち、共通チェックが使うメソッドだけを用意したテスト用オブジェクトです。
function createPage(url, passwordFields = 0) {
  return {
    url: () => url,
    locator: () => ({
      count: async () => passwordFields,
    }),
  };
}

// HTTPステータスに応じたok()の結果を返す、テスト用レスポンスです。
function createResponse(status) {
  return {
    ok: () => status >= 200 && status < 300,
    status: () => status,
  };
}

test('accepts a successful page on the expected host', async () => {
  await assertSuccessfulNavigation(
    createPage('https://haken.en-japan.com/kanto/list_wish/'),
    createResponse(200),
    'エン派遣',
    'haken.en-japan.com',
    'https://haken.en-japan.com/kanto/list_wish/',
  );
});

test('rejects missing and unsuccessful responses', async () => {
  const page = createPage('https://haken.en-japan.com/kanto/list_wish/');

  await assert.rejects(
    assertSuccessfulNavigation(page, null, 'エン派遣', 'haken.en-japan.com', 'https://example.com'),
    /レスポンスを確認できません/,
  );
  await assert.rejects(
    assertSuccessfulNavigation(page, createResponse(503), 'エン派遣', 'haken.en-japan.com', 'https://example.com'),
    /HTTP 503/,
  );
});

test('rejects login pages and unexpected hosts', async () => {
  await assert.rejects(
    assertSuccessfulNavigation(
      createPage('https://haken.en-japan.com/login'),
      createResponse(200),
      'エン派遣',
      'haken.en-japan.com',
      'https://haken.en-japan.com/login',
    ),
    /ログイン画面/,
  );

  await assert.rejects(
    assertSuccessfulNavigation(
      createPage('https://haken.en-japan.com/list', 1),
      createResponse(200),
      'エン派遣',
      'haken.en-japan.com',
      'https://haken.en-japan.com/list',
    ),
    /ログイン画面/,
  );

  await assert.rejects(
    assertSuccessfulNavigation(
      createPage('https://other.example/login'),
      createResponse(200),
      'エン派遣',
      'haken.en-japan.com',
      'https://haken.en-japan.com/list',
    ),
    /想定外のページ/,
  );
});

test('wraps navigation failures with site and URL context', async () => {
  const url = 'https://haken.en-japan.com/kanto/list_wish/';
  const successfulPage = createPage(url);
  successfulPage.goto = async () => createResponse(200);
  await navigateToUrl(successfulPage, url, 'エン派遣', 'haken.en-japan.com');

  const failedPage = createPage(url);
  // goto が通信エラーを投げる状況を再現します。
  failedPage.goto = async () => {
    throw new Error('network unavailable');
  };

  await assert.rejects(
    navigateToUrl(failedPage, url, 'エン派遣', 'haken.en-japan.com'),
    /エン派遣ページへの遷移に失敗しました.*network unavailable/,
  );
});
