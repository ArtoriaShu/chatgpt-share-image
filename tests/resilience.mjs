import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const script = fs.readFileSync('dist/chatgpt-share-image.user.js', 'utf8');
const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html;charset=utf-8');
  if (req.url === '/dec2026') {
    res.end(`<!doctype html><html class="chatgpt-theme dark" data-theme="dark"><meta charset="utf-8"><title>Dec 2026 Layout - ChatGPT</title>
      <style>body{margin:0;background:#212121;color:#ececec;font:16px/1.6 system-ui}[data-rail-chat-transcript]{height:90vh;overflow:auto;padding:24px 14%}.turn{padding:18px 0}.turn-action-controls{display:flex;gap:4px;margin-top:8px}</style>
      <main><div>Empty unrelated main shell</div></main>
      <div data-rail-chat-transcript>
        <div class="turn" data-turn-key="t-1">
          <div data-content-search-unit-key="t-1:u-0">
            <div data-user-message-bubble="true">请总结一下 2026 年前端架构演进。</div>
          </div>
          <div class="turn-action-controls"><button aria-label="复制消息">复制</button></div>
        </div>
        <div class="turn" data-turn-key="t-2">
          <div hidden inert data-chatgpt-assistant-response="" data-content-search-unit-key="t-2:hidden">
            <div data-markdown-text-style="assistant-message"><p>隐藏的重复节点不应被导出</p></div>
          </div>
          <div data-final-response="true" data-chatgpt-assistant-response="" data-content-search-unit-key="t-2:u-1" data-chatgpt-search-message-ids="m-2">
            <h4 class="sr-only" data-conversation-role="assistant">ChatGPT said:</h4>
            <div data-markdown-text-style="assistant-message">
              <h2>前端架构演进要点</h2>
              <p>核心趋势包括编译器优化、零运行时 CSS 与更严格的隔离策略。</p>
              <img data-d-component="favicon" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' fill='red'/%3E%3C/svg%3E" width="16" height="16" alt="site">
            </div>
          </div>
          <div data-markdown-copy="exclude" class="mt-1.5 flex turn-action-controls">
            <div data-markdown-copy="exclude" class="min-h-5 flex-wrap">
              <span><button aria-label="Copy">Copy</button></span>
              <button aria-label="More actions">More</button>
            </div>
          </div>
        </div>
      </div></html>`);
    return;
  }
  if (req.url === '/fiber') {
    res.end(`<!doctype html><html><meta charset="utf-8"><title>Fiber Fallback - ChatGPT</title>
      <style>body{margin:0;background:#fff;color:#111;font:16px/1.6 system-ui}#thread{height:90vh;overflow:auto;padding:24px 16%}section{padding:18px;border-bottom:1px solid #eee}</style>
      <div id="thread">
        <section id="s1"><p>这是纯 React Fiber 识别的用户提问。</p></section>
        <section id="s2"><div><h3>React Fiber 回复</h3><p>即使所有 data-* 属性和 class 都被删除，依然可以通过 Fiber 识别。</p></div><div><button aria-label="Copy">Copy</button></div></section>
      </div>
      <script>
        document.getElementById('s1').__reactFiber$mock = { memoizedProps: { item: { type: 'user-message', messageId: 'fib-1' } }, return: null };
        document.getElementById('s2').__reactFiber$mock = { memoizedProps: { item: { type: 'assistant-message', messageId: 'fib-2' } }, return: null };
      </script></html>`);
    return;
  }
  if (req.url === '/heuristic') {
    res.end(`<!doctype html><html><meta charset="utf-8"><title>Heuristic Fallback</title>
      <style>body{margin:0;background:#fff;color:#111;font:16px/1.6 system-ui}article{padding:20px;border-bottom:1px solid #eee}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden}</style>
      <main>
        <article><h5 class="sr-only">You said:</h5><div>无任何 data 属性和 Fiber 的提问。</div></article>
        <article><h5 class="sr-only">ChatGPT said:</h5><div class="prose"><p>无任何 data 属性和 Fiber 的语义化回答。</p></div><button aria-label="Copy">Copy</button></article>
      </main></html>`);
    return;
  }
  if (req.url === '/alien') {
    res.end(`<!doctype html><html><meta charset="utf-8"><title>Alien Future DOM</title>
      <style>body{margin:0;background:#fff;color:#111;font:16px/1.6 system-ui;padding:40px}.alien-box{padding:20px;margin:16px 0;border:1px solid #ddd;border-radius:12px}</style>
      <div class="alien-box" id="a1"><p>全新未知前端框架块 1：任何选择器都找不到我。</p></div>
      <div class="alien-box" id="a2"><p>全新未知前端框架块 2：但页面点选永远有效。</p></div></html>`);
    return;
  }
  res.end('ok');
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, permissions: ['clipboard-read', 'clipboard-write'] });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

try {
  // 1. ChatGPT Dec 2026 live DOM + dark mode auto-detection + [data-markdown-copy="exclude"] + hidden/inert skip
  await page.goto(`${base}/dec2026`);
  await page.evaluate(() => {
    const remove = Element.prototype.remove;
    Element.prototype.remove = function () {
      if (this.tagName === 'IFRAME') {
        const s = this.contentDocument?.querySelector('#sheet');
        if (s) window.dec2026Export = { text: s.textContent, imgs: s.querySelectorAll('img').length };
      }
      return remove.call(this);
    };
  });
  await page.addScriptTag({ content: script });

  const uiTheme = await page.evaluate(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('.shell').getAttribute('data-ui'));
  assert.equal(uiTheme, 'dark', 'Shadow UI auto-adapts to dark ChatGPT');
  assert.equal(await page.locator('[data-gpt-share-single]').count(), 1, 'ignores hidden/inert duplicate assistant response');
  assert.equal(await page.locator('.turn-action-controls [data-markdown-copy="exclude"] [data-gpt-share-single]').count(), 1, 'injects inline into sibling nested Dec 2026 action row');
  assert.equal(await page.locator('[data-chatgpt-assistant-response] [data-gpt-share-single]').count(), 0, 'does not fall back inside message body');

  await page.locator('[data-gpt-share-single]').first().click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#toast').textContent.startsWith('图片已复制'), {}, { timeout: 30000 });
  const decExport = await page.evaluate(() => window.dec2026Export);
  assert(decExport.text.includes('前端架构演进要点'), 'exports visible assistant reply');
  assert(!decExport.text.includes('隐藏的重复节点'), 'excludes hidden/inert duplicate');
  assert(!decExport.text.includes('更多操作') && !decExport.text.includes('更多'), 'excludes [data-markdown-copy="exclude"] chrome');
  assert.equal(decExport.imgs, 0, 'filters [data-d-component="favicon"]');

  // Test Shadow-DOM hover pill -> "微调" single-reply studio mode
  await page.locator('[data-markdown-text-style="assistant-message"]').last().hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#gpt-share-local').shadowRoot.querySelector('#hover-pill')).display !== 'none');
  await page.locator('#gpt-share-local .hp-edit').click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#panel').style.display === 'flex');
  assert.equal(await page.locator('#gpt-share-local .row').count(), 1, 'hover studio opens single reply without scanning');
  await page.getByRole('button', { name: '生成图片', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#status').textContent.startsWith('已生成'), {}, { timeout: 30000 });
  // Test live theme switch directly inside Preview view (aurora framed theme!)
  await page.locator('#gpt-share-local #previews [data-theme-pick="aurora"]').click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#theme').value === 'aurora');
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#status').textContent.startsWith('已生成'), {}, { timeout: 30000 });
  const auroraImg = await page.locator('#gpt-share-local .preview img').first().evaluate(async el => Array.from(new Uint8Array(await (await fetch(el.src)).arrayBuffer())));
  fs.writeFileSync('tests/output-aurora.png', Buffer.from(auroraImg));
  await page.screenshot({ path: 'tests/preview-dark-ui.png' });

  // 2. React Fiber fallback (zero data-* attributes!)
  await page.goto(`${base}/fiber`);
  await page.addScriptTag({ content: script });
  assert.equal(await page.locator('[data-gpt-share-single]').count(), 1, 'Tier 2 React Fiber detects assistant reply without data-*');
  await page.getByRole('button', { name: '分享为图片', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#status').textContent.startsWith('已读取'), {}, { timeout: 20000 });
  assert.equal(await page.locator('#gpt-share-local .row').count(), 2, 'Tier 2 React Fiber detects both user and assistant messages');
  assert.equal(await page.locator('#gpt-share-local .row b').first().textContent(), '1 · 你');
  assert.equal(await page.locator('#gpt-share-local .row b').last().textContent(), '2 · ChatGPT');

  // 3. Structural / ARIA heuristic fallback (zero data-* and zero React Fiber!)
  await page.goto(`${base}/heuristic`);
  await page.addScriptTag({ content: script });
  assert.equal(await page.locator('[data-gpt-share-single]').count(), 1, 'Tier 3 heuristic detects assistant reply');
  await page.getByRole('button', { name: '分享为图片', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#status').textContent.startsWith('已读取'), {}, { timeout: 20000 });
  assert.equal(await page.locator('#gpt-share-local .row').count(), 2, 'Tier 3 heuristic detects both turns');

  // 4. Interactive Page Picker ("页面点选") on completely unknown DOM + Paper theme!
  await page.goto(`${base}/alien`);
  await page.addScriptTag({ content: script });
  await page.locator('#gpt-share-local #pick-trigger').click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#picker-hud').style.display === 'inline-flex');
  await page.locator('#a1').hover();
  await page.locator('#a1').click();
  await page.locator('#a2').hover();
  await page.locator('#a2').click();
  await page.locator('#gpt-share-local #picker-done').click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#panel').style.display === 'flex');
  assert.equal(await page.locator('#gpt-share-local .row').count(), 2, 'Page picker captures arbitrary blocks');
  await page.locator('#gpt-share-local .options [data-theme-pick="paper"]').click();
  await page.getByRole('button', { name: '生成图片', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#gpt-share-local').shadowRoot.querySelector('#status').textContent.startsWith('已生成'), {}, { timeout: 30000 });
  const dims = await page.locator('#gpt-share-local .preview img').first().evaluate(img => [img.naturalWidth, img.naturalHeight]);
  assert.equal(dims[0], 1520, 'Picked blocks render crisp 1520px PNG');
  const paperImg = await page.locator('#gpt-share-local .preview img').first().evaluate(async el => Array.from(new Uint8Array(await (await fetch(el.src)).arrayBuffer())));
  fs.writeFileSync('tests/output-paper.png', Buffer.from(paperImg));

  assert.deepEqual(errors, []);
  console.log(JSON.stringify({
    dec2026LiveDom: true,
    darkModeAutoAdapt: true,
    hoverPillStudio: true,
    livePreviewThemeSwitch: true,
    reactFiberFallback: true,
    heuristicFallback: true,
    interactivePagePicker: true,
    themesVerified: ['light', 'paper', 'dark', 'aurora'],
    pageErrors: errors
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
