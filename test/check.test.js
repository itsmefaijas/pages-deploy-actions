const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const C = require('../lib/check');
test('demo site is clean', () => { const r = C.checkDir(path.join(__dirname, '..', 'site')); assert.equal(r.pages, 2); assert.deepEqual(r.problems, []); });
test('finds problems', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<html><head><title>x</title></head><body>\n<h1>A</h1><h3 id="a">B</h3><p id="a"></p>\n<img src="x.png">\n<a href="missing.html">m</a><a href="#nope">n</a><a href="b.html#zz">z</a><a href="b.html#ok">ok</a>\n<a href="https://e.com" target="_blank">e</a><input id="q"><!-- <a href="gone.html"> -->\n</body></html>');
  fs.writeFileSync(path.join(dir, 'b.html'), '<html lang="en"><head><meta name="viewport" content="x"><title>b</title></head><body><h1 id="ok">b</h1><label for="f">F</label><input id="f"></body></html>');
  const r = C.checkDir(dir), msgs = r.problems.map(p => p.kind + ': ' + p.msg);
  ['error: <html> has no lang attribute', 'error: duplicate id "a"', 'error: <img src="x.png"> has no alt text (use alt="" for decoration)', 'error: broken link: missing.html', 'error: missing anchor #nope in index.html', 'error: missing anchor #zz in b.html', 'error: broken link: x.png', 'warning: heading jumps from h1 to h3', 'warning: link with target="_blank" should have rel="noopener"', 'warning: form field without a label', 'warning: no <meta name="viewport"> (page may not fit phones)'].forEach(m => assert.ok(msgs.includes(m), 'missing: ' + m + '\n' + msgs.join('\n')));
  assert.ok(!msgs.some(m => m.includes('gone.html')), 'comments ignored'); assert.ok(!msgs.some(m => m.includes('b.html#ok')));
  assert.equal(r.problems.filter(p => p.file === 'b.html').length, 0);
});
test('attrs parser', () => { assert.deepEqual(C.attrs('<img src=a.png alt="" data-x=\'1\' hidden>'), { src: 'a.png', alt: '', 'data-x': '1', hidden: '' }); });
