const assert = require('node:assert/strict');
const test = require('node:test');
const enJapan = require('../scrapers/enJapan');
const cdc = require('../scrapers/cdc');
const siteTemplate = require('../scrapers/siteTemplate');

// 新しいサイトを追加するときも、共通の名前・ドメイン・実行関数を公開する約束を守ります。
test('active scrapers expose the shared site interface', () => {
  for (const scraper of [enJapan, cdc]) {
    assert.equal(typeof scraper.name, 'string');
    assert.ok(scraper.name.length > 0);
    assert.equal(typeof scraper.source, 'string');
    assert.match(scraper.source, /^[a-z0-9.-]+$/);
    assert.equal(typeof scraper.scrape, 'function');
  }
});

// 未設定のテンプレートが間違って実行されても、サイトへ接続しないことを確認します。
test('the unconfigured template fails closed', async () => {
  await assert.rejects(
    siteTemplate.scrape({}),
    /scrapers\/siteTemplate\.js のサイト情報を設定してください/,
  );
});

// CDCの一覧ページ遷移で、共通チェックにサイト名とホスト名を渡すことを確認します。
test('the CDC scraper validates navigation with its configured site details', async () => {
  let currentUrl = '';
  const page = {
    goto: async url => {
      currentUrl = url;
      return { ok: () => true };
    },
    url: () => currentUrl,
    locator: () => ({ count: async () => 0 }),
    waitForFunction: async () => {
      throw new Error('test page has no search results');
    },
  };

  await assert.rejects(
    cdc.scrape(page),
    /キャリアITの検索結果が表示されませんでした/,
  );
});
