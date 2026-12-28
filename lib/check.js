/* Zero-dependency static site checker: broken internal links and anchors, missing files, alt text, lang, title, duplicate ids,
   heading jumps, labels, empty links and buttons, iframe titles, meta description, duplicate titles, orphan pages and big files.
   Node: require('./lib/check'). Browser: window.SiteCheck (checkFiles only; checkDir needs Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SiteCheck = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var BIG = 1024 * 1024;
  function strip(html) { return html.replace(/<!--[\s\S]*?-->/g, function (m) { return m.replace(/[^\n]/g, ' '); }).replace(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi, function (m, t, a, body) { return '<' + t + a + '>' + body.replace(/[^\n]/g, ' ') + '</' + t + '>'; }); }
  function attrs(tag) { var o = {}, re = /([\w:-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g, m; tag = tag.replace(/^<\w+/, '').replace(/\/?>$/, ''); while ((m = re.exec(tag))) o[m[1].toLowerCase()] = m[3] != null ? m[3] : m[4] != null ? m[4] : m[5] != null ? m[5] : ''; return o; }
  function tags(html, name) { var re = new RegExp('<' + name + '\\b[^>]*>', 'gi'), out = [], m; while ((m = re.exec(html))) out.push({ attrs: attrs(m[0]), index: m.index, end: m.index + m[0].length }); return out; }
  function lineOf(html, i) { return html.slice(0, i).split('\n').length; }
  function textOf(s) { return s.replace(/<img\b[^>]*\balt\s*=\s*("([^"]*)"|'([^']*)')[^>]*>/gi, ' $2$3 ').replace(/<svg\b[\s\S]*?<\/svg>/gi, function (m) { var t = /<title>([\s\S]*?)<\/title>/i.exec(m); return t ? ' ' + t[1] + ' ' : ' '; }).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function inner(html, tag, start) { var re = new RegExp('</' + tag + '\\s*>', 'ig'); re.lastIndex = start; var m = re.exec(html); return m ? html.slice(start, m.index) : ''; }
  function hasName(a) { return a['aria-label'] || a['aria-labelledby'] || a.title; }
  /** analyse one HTML string; returns {ids, links:[{url, line}], title, problems:[{line, kind, msg}]} */
  function analyse(raw) {
    var html = strip(String(raw)), problems = [], ids = {}, links = [];
    function add(i, kind, msg) { problems.push({ line: lineOf(html, i), kind: kind, msg: msg }); }
    var h = tags(html, 'html')[0]; if (!h || !h.attrs.lang) add(h ? h.index : 0, 'error', '<html> has no lang attribute');
    var t = /<title>([\s\S]*?)<\/title>/i.exec(html), title = t ? t[1].replace(/\s+/g, ' ').trim() : ''; if (!title) add(t ? t.index : 0, 'error', 'page has no <title>');
    if (!/<meta\b[^>]*name=["']?viewport/i.test(html)) add(0, 'warning', 'no <meta name="viewport"> (page may not fit phones)');
    if (!/<meta\b[^>]*name=["']?description["']?[^>]*content=["'][^"']+/i.test(html) && !/<meta\b[^>]*content=["'][^"']+["'][^>]*name=["']?description/i.test(html) && !/http-equiv=["']?refresh/i.test(html)) add(0, 'warning', 'no <meta name="description"> (search engines show it under your title)');
    var re = /\sid\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, m; while ((m = re.exec(html))) { var id = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4]; if (ids[id]) add(m.index, 'error', 'duplicate id "' + id + '"'); ids[id] = true; }
    tags(html, 'a').forEach(function (a) { if (a.attrs.name) ids[a.attrs.name] = true; });
    tags(html, 'img').forEach(function (img) { if (!('alt' in img.attrs)) add(img.index, 'error', '<img src="' + (img.attrs.src || '') + '"> has no alt text (use alt="" for decoration)'); if (img.attrs.src) links.push({ url: img.attrs.src, line: lineOf(html, img.index) }); if (img.attrs.srcset) img.attrs.srcset.split(',').forEach(function (c) { var u = c.trim().split(/\s+/)[0]; if (u) links.push({ url: u, line: lineOf(html, img.index) }); }); });
    ['a', 'link'].forEach(function (n) { tags(html, n).forEach(function (a) {
      if (a.attrs.href != null) links.push({ url: a.attrs.href, line: lineOf(html, a.index), a: n === 'a' });
      if (n !== 'a') return;
      if (a.attrs.target === '_blank' && !/noopener|noreferrer/.test(a.attrs.rel || '')) add(a.index, 'warning', 'link with target="_blank" should have rel="noopener"');
      if (a.attrs.href != null && !hasName(a.attrs) && !textOf(inner(html, 'a', a.end))) add(a.index, 'warning', 'link has no text (screen readers cannot name it)');
      if (a.attrs.href != null && !a.attrs.href.trim()) add(a.index, 'warning', 'link with an empty href');
    }); });
    tags(html, 'button').forEach(function (b) { if (!hasName(b.attrs) && !textOf(inner(html, 'button', b.end))) add(b.index, 'warning', 'button has no text or aria-label'); });
    tags(html, 'iframe').forEach(function (f) { if (!f.attrs.title) add(f.index, 'warning', '<iframe> needs a title'); });
    ['script', 'source', 'iframe', 'video', 'audio'].forEach(function (n) { tags(html, n).forEach(function (s) { if (s.attrs.src) links.push({ url: s.attrs.src, line: lineOf(html, s.index) }); if (n === 'video' && s.attrs.poster) links.push({ url: s.attrs.poster, line: lineOf(html, s.index) }); }); });
    var hre = /<h([1-6])\b/gi, last = 0, h1 = 0; while ((m = hre.exec(html))) { var lv = +m[1]; if (lv === 1) h1++; if (last && lv > last + 1) add(m.index, 'warning', 'heading jumps from h' + last + ' to h' + lv); last = lv; }
    if (h1 === 0) add(0, 'warning', 'page has no <h1>'); if (h1 > 1) add(0, 'warning', 'page has ' + h1 + ' <h1> headings');
    ['input', 'select', 'textarea'].forEach(function (n) { tags(html, n).forEach(function (inp) { var ty = (inp.attrs.type || 'text').toLowerCase(); if (n === 'input' && ['hidden', 'submit', 'button', 'reset', 'image'].indexOf(ty) >= 0) return; if (!hasName(inp.attrs) && !(inp.attrs.id && new RegExp('<label\\b[^>]*for=["\']?' + inp.attrs.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\'\\s>]', 'i').test(html)) && !/<label\b(?:(?!<\/label>)[\s\S])*$/i.test(html.slice(0, inp.index))) add(inp.index, 'warning', 'form field without a label'); }); });
    return { ids: ids, links: links, title: title, problems: problems };
  }
  function norm(p) { var out = []; p.split('/').forEach(function (s) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); }); return out.join('/'); }
  function dirname(p) { var i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); }
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  /** files: {'path/in/site.html': htmlString (for .html) or a size in bytes (other files)}. opts: {base: '/repo/', orphans: true, ignore: ['drafts/']} */
  function checkFiles(files, opts) {
    opts = opts || {}; var base = '/' + String(opts.base || '/').replace(/^\/+|\/+$/g, '') + '/'; if (base === '//') base = '/';
    var ignore = (opts.ignore || []).filter(Boolean), skip = function (f) { return ignore.some(function (g) { return f.indexOf(g) === 0; }); };
    var exists = {}, pages = {}, problems = [], linked = {}, titles = {};
    Object.keys(files).forEach(function (f) { exists[f] = true; });
    Object.keys(files).filter(function (f) { return /\.html?$/i.test(f) && !skip(f); }).forEach(function (f) { pages[f] = analyse(files[f]); });
    Object.keys(files).forEach(function (f) { if (!/\.html?$/i.test(f) && typeof files[f] === 'number' && files[f] > BIG && !skip(f)) problems.push({ file: f, line: 1, kind: 'warning', msg: 'large file (' + (files[f] / BIG).toFixed(1) + ' MB) is slow to load on phones' }); });
    Object.keys(pages).forEach(function (pg) {
      var P = pages[pg]; P.problems.forEach(function (p) { problems.push({ file: pg, line: p.line, kind: p.kind, msg: p.msg }); });
      if (P.title) (titles[P.title] = titles[P.title] || []).push(pg);
      P.links.forEach(function (l) {
        var u = l.url.trim(); if (!u || /^(https?:|mailto:|tel:|data:|javascript:|\/\/|sms:|blob:)/i.test(u)) { if (/^javascript:/i.test(u)) problems.push({ file: pg, line: l.line, kind: 'warning', msg: 'javascript: link' }); return; }
        var hash = '', q = u.indexOf('#'); if (q >= 0) { hash = dec(u.slice(q + 1)); u = u.slice(0, q); } u = u.split('?')[0];
        var target;
        if (!u) target = pg;
        else if (u[0] === '/') { if (u.indexOf(base) !== 0 && u + '/' !== base) { problems.push({ file: pg, line: l.line, kind: 'error', msg: 'link outside the site: ' + l.url + ' (does not start with ' + base + ')' }); return; } target = norm(dec(u.slice(base.length))) + (/\/$/.test(u) ? '/' : ''); }
        else target = norm(dirname(pg) + '/' + dec(u)) + (/\/$/.test(u) ? '/' : '');
        if (target === '' || target === '/' || /\/$/.test(target) || (exists[target + '/index.html'] && !exists[target])) target = (target.replace(/\/$/, '') ? target.replace(/\/$/, '') + '/' : '') + 'index.html';
        if (!exists[target]) { problems.push({ file: pg, line: l.line, kind: 'error', msg: 'broken link: ' + l.url + (u[0] === '/' && base === '/' ? ' (on a project site, run with --base /your-repo/)' : '') }); return; }
        if (l.a && target !== pg) linked[target] = true;
        if (hash && hash !== 'top' && pages[target] && !pages[target].ids[hash]) problems.push({ file: pg, line: l.line, kind: 'error', msg: 'missing anchor #' + hash + ' in ' + target });
      });
    });
    Object.keys(titles).forEach(function (t) { if (titles[t].length > 1) titles[t].forEach(function (pg) { problems.push({ file: pg, line: 1, kind: 'warning', msg: 'same <title> as ' + titles[t].filter(function (x) { return x !== pg; }).join(', ') + ': "' + t + '"' }); }); });
    if (opts.orphans) Object.keys(pages).forEach(function (pg) { if (pg !== 'index.html' && !/(^|\/)404\.html$/.test(pg) && !linked[pg]) problems.push({ file: pg, line: 1, kind: 'warning', msg: 'no page links here (orphan page)' }); });
    problems.sort(function (a, b) { return a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line; });
    var ext = []; Object.keys(pages).forEach(function (pg) { pages[pg].links.forEach(function (l) { if (/^https?:\/\//i.test(l.url.trim())) ext.push({ file: pg, line: l.line, url: l.url.trim() }); }); });
    return { pages: Object.keys(pages).length, files: Object.keys(files).length, problems: problems, external: ext, errors: problems.filter(function (p) { return p.kind === 'error'; }).length, warnings: problems.filter(function (p) { return p.kind === 'warning'; }).length };
  }
  /** Node only: read a folder and check it. */
  function checkDir(root, opts) {
    var fs = require('fs'), path = require('path'), files = {};
    (function walk(dir) { fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) { if (e.name === '.git' || e.name === 'node_modules') return; var p = path.join(dir, e.name), r = path.relative(root, p).split(path.sep).join('/'); if (e.isDirectory()) walk(p); else files[r] = /\.html?$/i.test(e.name) ? fs.readFileSync(p, 'utf8') : fs.statSync(p).size; }); })(root);
    return checkFiles(files, opts);
  }
  /** Node 18+: check external links with HEAD (then GET), a few at a time. Returns [{file, line, url, status}] for the ones that fail. */
  async function checkExternal(list, opts) {
    opts = opts || {}; var seen = {}, uniq = list.filter(function (l) { if (seen[l.url]) return false; seen[l.url] = 1; return true; }), bad = [], status = {}, i = 0, n = opts.concurrency || 6, f = opts.fetch || fetch;
    async function one(u) { for (var method of ['HEAD', 'GET']) { var tm; try { var ctl = new AbortController(); tm = setTimeout(function () { ctl.abort(); }, opts.timeout || 10000); var r = await f(u, { method: method, redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': 'site-check' } }); clearTimeout(tm); if (r.status < 400 || r.status === 429 || r.status === 403 && method === 'GET') return r.status; if (method === 'GET') return r.status; } catch (e) { clearTimeout(tm); if (method === 'GET') return 'no answer'; } } }
    await Promise.all(Array.from({ length: Math.min(n, uniq.length) }, async function () { while (i < uniq.length) { var u = uniq[i++].url; status[u] = await one(u); } }));
    list.forEach(function (l) { var s = status[l.url]; if (typeof s !== 'number' || s >= 400 && s !== 429 && s !== 403) bad.push({ file: l.file, line: l.line, url: l.url, status: s }); });
    return bad;
  }
  return { analyse: analyse, checkFiles: checkFiles, checkDir: checkDir, checkExternal: checkExternal, attrs: attrs };
});
