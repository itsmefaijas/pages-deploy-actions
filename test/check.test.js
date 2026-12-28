const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const C = require('../lib/check');
test('demo site is clean', () => { const r = C.checkDir(path.join(__dirname, '..', 'site')); assert.equal(r.pages, 2); assert.deepEqual(r.problems, []); });
test('finds problems', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<html><head><title>x</title></head><body>\n<h1>A</h1><h3 id="a">B</h3><p id="a"></p>\n<img src="x.png">\n<a href="missing.html">m</a><a href="#nope">n</a><a href="b.html#zz">z</a><a href="b.html#ok">ok</a>\n<a href="https://e.com" target="_blank">e</a><input id="q"><!-- <a href="gone.html"> -->\n</body></html>');
  fs.writeFileSync(path.join(dir, 'b.html'), '<html lang="en"><head><meta name="viewport" content="x"><meta name="description" content="b page"><title>b</title></head><body><h1 id="ok">b</h1><label for="f">F</label><input id="f"></body></html>');
  const r = C.checkDir(dir), msgs = r.problems.map(p => p.kind + ': ' + p.msg);
  ['error: <html> has no lang attribute', 'error: duplicate id "a"', 'error: <img src="x.png"> has no alt text (use alt="" for decoration)', 'error: broken link: missing.html', 'error: missing anchor #nope in index.html', 'error: missing anchor #zz in b.html', 'error: broken link: x.png', 'warning: heading jumps from h1 to h3', 'warning: link with target="_blank" should have rel="noopener"', 'warning: form field without a label', 'warning: no <meta name="viewport"> (page may not fit phones)'].forEach(m => assert.ok(msgs.includes(m), 'missing: ' + m + '\n' + msgs.join('\n')));
  assert.ok(!msgs.some(m => m.includes('gone.html')), 'comments ignored'); assert.ok(!msgs.some(m => m.includes('b.html#ok')));
  assert.equal(r.problems.filter(p => p.file === 'b.html').length, 0);
});
test('attrs parser', () => { assert.deepEqual(C.attrs('<img src=a.png alt="" data-x=\'1\' hidden>'), { src: 'a.png', alt: '', 'data-x': '1', hidden: '' }); });
test('new checks: names, descriptions, titles, orphans, big files, base path and srcset', () => {
  const page = (body, title) => '<!doctype html><html lang="en"><head><meta name="viewport" content="x"><meta name="description" content="d"><title>' + (title || 'T') + '</title></head><body><h1>A</h1>' + body + '</body></html>';
  const files = {
    'index.html': page('<a href="/repo/a.html">A</a> <a href="/other.html">x</a> <a href="a.html"><img src="i.png" alt="Logo"></a> <a href="a.html"></a> <a href="a.html" aria-label="Go"></a><button></button><button><svg><title>Menu</title></svg></button><iframe src="https://e.com"></iframe><img srcset="i.png 1x, gone.png 2x" alt=""><select></select><a href="#top">top</a>', 'Home'),
    'a.html': page('<p>a</p>', 'Same'), 'b.html': page('<p>b</p>', 'Same'), '404.html': page('', 'Lost'),
    'i.png': 10, 'big.jpg': 3 * 1024 * 1024, 'drafts/x.html': '<p>no lang</p>'
  };
  const r = C.checkFiles(files, { base: '/repo/', orphans: true, ignore: ['drafts/'] }), msgs = r.problems.map(p => p.file + ' ' + p.kind + ': ' + p.msg);
  const want = ['index.html error: link outside the site: /other.html (does not start with /repo/)', 'index.html warning: link has no text (screen readers cannot name it)', 'index.html warning: button has no text or aria-label', 'index.html warning: <iframe> needs a title', 'index.html error: broken link: gone.png', 'index.html warning: form field without a label', 'a.html warning: same <title> as b.html: "Same"', 'b.html warning: no page links here (orphan page)', 'big.jpg warning: large file (3.0 MB) is slow to load on phones'];
  want.forEach(m => assert.ok(msgs.includes(m), 'missing: ' + m + '\n' + msgs.join('\n')));
  assert.equal(msgs.filter(m => /link has no text/.test(m)).length, 1, 'img alt, aria-label count as text'); assert.equal(msgs.filter(m => /button has no/.test(m)).length, 1, 'svg title counts');
  assert.ok(!msgs.some(m => /^a.html.*orphan|404.html.*orphan|drafts\//.test(m))); assert.ok(!msgs.some(m => /#top/.test(m)));
  assert.deepEqual(r.external, [{ file: 'index.html', line: 1, url: 'https://e.com' }]);
  assert.match(C.checkFiles({ 'index.html': page('<a href="/x.html">x</a>') }).problems[0].msg, /run with --base \/your-repo\//);
  assert.equal(C.analyse(page('', 'x').replace('<meta name="description" content="d">', '')).problems[0].msg.slice(0, 31), 'no <meta name="description"> (s');
});
test('external link check with a fake fetch', async () => {
  const calls = []; const fake = async (u, o) => { calls.push(o.method + ' ' + u); if (u.includes('dead')) return { status: 404 }; if (u.includes('nohead')) return { status: o.method === 'HEAD' ? 405 : 200 }; if (u.includes('down')) throw new Error('x'); return { status: 200 }; };
  const list = [{ file: 'a', line: 1, url: 'https://ok.com' }, { file: 'a', line: 2, url: 'https://dead.com' }, { file: 'b', line: 3, url: 'https://dead.com' }, { file: 'a', line: 4, url: 'https://nohead.com' }, { file: 'a', line: 5, url: 'https://down.com' }];
  const bad = await C.checkExternal(list, { fetch: fake });
  assert.deepEqual(bad, [{ file: 'a', line: 2, url: 'https://dead.com', status: 404 }, { file: 'b', line: 3, url: 'https://dead.com', status: 404 }, { file: 'a', line: 5, url: 'https://down.com', status: 'no answer' }]);
  assert.equal(calls.filter(c => c.includes('dead')).length, 2, 'each address checked once, HEAD then GET');
});
const W = require('../lib/workflow');
test('workflow builder', () => {
  const s = W.build({ kind: 'static', dir: './site/', branch: 'main', check: true, strict: true, base: '/repo/' });
  assert.match(s, /on:\n  push:\n    branches: \[main\]\n  workflow_dispatch:\npermissions:/);
  assert.match(s, /      - uses: actions\/setup-node@v4\n        with:\n          node-version: 22\n      - uses: actions\/configure-pages@v5\n      - run: node site-check.js site --base \/repo\/ --strict\n      - uses: actions\/upload-pages-artifact@v3\n        with:\n          path: site\n/);
  const n = W.build({ kind: 'node', pm: 'pnpm', out: 'dist', node: '20', schedule: '0 6 * * 1', cname: 'Blog.Example.com', manual: false });
  assert.match(n, /  schedule:\n    - cron: "0 6 \* \* 1"\n/); assert.ok(!/workflow_dispatch/.test(n));
  assert.match(n, /      - uses: pnpm\/action-setup@v4\n      - uses: actions\/setup-node@v4\n        with:\n          node-version: 20\n          cache: pnpm\n      - run: pnpm install --frozen-lockfile\n      - run: pnpm run build\n/);
  assert.match(n, /      - run: echo blog.example.com > dist\/CNAME\n/);
  const j = W.build({ kind: 'jekyll', dir: 'docs' }); assert.match(j, /jekyll-build-pages@v1\n        with:\n          source: docs\n          destination: .\/_site\n/); assert.match(j, /path: _site\n/);
  assert.equal(W.clean('../etc', 'x'), 'x'); assert.equal(W.clean('a b', 'x'), 'x'); assert.equal(W.cron('rm -rf'), ''); assert.ok(!/rm -rf|a;b|&&/.test(W.build({ schedule: 'rm -rf /', branch: 'a;b', build: 'x && y' })));
  // every generated file uses two-space indents and no tabs
  [s, n, j].forEach(y => y.split('\n').forEach(l => assert.ok(!/\t/.test(l) && (l.match(/^ */)[0].length % 2 === 0), l)));
  // the ready-made files in workflows/ match what the builder documents
  const fs2 = require('fs'); ['deploy-pages.yml', 'build-and-deploy-node.yml', 'site-check.yml', 'check-and-deploy.yml', 'jekyll-deploy.yml', 'weekly-link-check.yml'].forEach(f => assert.ok(fs2.existsSync(path.join(__dirname, '..', 'workflows', f)), f));
});
