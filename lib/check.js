'use strict';
/* Zero-dependency static site checker: broken internal links and anchors, missing files, alt text, lang, title, duplicate ids, heading jumps. */
var fs = require('fs'), path = require('path');
function walk(dir) { var out = []; fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) { if (e.name === '.git' || e.name === 'node_modules') return; var p = path.join(dir, e.name); if (e.isDirectory()) out = out.concat(walk(p)); else out.push(p); }); return out; }
function strip(html) { return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, function (m, t) { return '<' + t + '></' + t + '>'; }); }
function attrs(tag) { var o = {}, re = /([\w:-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g, m; tag = tag.replace(/^<\w+/, '').replace(/\/?>$/, ''); while ((m = re.exec(tag))) o[m[1].toLowerCase()] = m[3] != null ? m[3] : m[4] != null ? m[4] : m[5] != null ? m[5] : ''; return o; }
function tags(html, name) { var re = new RegExp('<' + name + '\\b[^>]*>', 'gi'), out = [], m; while ((m = re.exec(html))) out.push({ attrs: attrs(m[0]), index: m.index }); return out; }
function lineOf(html, i) { return html.slice(0, i).split('\n').length; }
/** analyse one HTML string; returns {ids, links:[{url, line}], problems:[{line, kind, msg}]} */
function analyse(raw) {
  var html = strip(raw), problems = [], ids = {}, links = [];
  function add(i, kind, msg) { problems.push({ line: lineOf(html, i), kind: kind, msg: msg }); }
  var h = tags(html, 'html')[0]; if (!h || !h.attrs.lang) add(h ? h.index : 0, 'error', '<html> has no lang attribute');
  var t = /<title>([\s\S]*?)<\/title>/i.exec(html); if (!t || !t[1].trim()) add(0, 'error', 'page has no <title>');
  if (!/<meta\b[^>]*name=["']?viewport/i.test(html)) add(0, 'warning', 'no <meta name="viewport"> (page may not fit phones)');
  var re = /\sid\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, m; while ((m = re.exec(html))) { var id = m[2] || m[3] || m[4]; if (ids[id]) add(m.index, 'error', 'duplicate id "' + id + '"'); ids[id] = true; }
  re = /\sname\s*=\s*"([^"]+)"/gi; tags(html, 'a').forEach(function (a) { if (a.attrs.name) ids[a.attrs.name] = true; });
  tags(html, 'img').forEach(function (img) { if (!('alt' in img.attrs)) add(img.index, 'error', '<img src="' + (img.attrs.src || '') + '"> has no alt text (use alt="" for decoration)'); if (img.attrs.src) links.push({ url: img.attrs.src, line: lineOf(html, img.index) }); });
  ['a', 'link'].forEach(function (n) { tags(html, n).forEach(function (a) { if (a.attrs.href != null) links.push({ url: a.attrs.href, line: lineOf(html, a.index) }); if (n === 'a' && a.attrs.target === '_blank' && !/noopener|noreferrer/.test(a.attrs.rel || '')) add(a.index, 'warning', 'link with target="_blank" should have rel="noopener"'); }); });
  ['script', 'source', 'iframe'].forEach(function (n) { tags(html, n).forEach(function (s) { if (s.attrs.src) links.push({ url: s.attrs.src, line: lineOf(html, s.index) }); }); });
  var hre = /<h([1-6])\b/gi, last = 0, h1 = 0; while ((m = hre.exec(html))) { var lv = +m[1]; if (lv === 1) h1++; if (last && lv > last + 1) add(m.index, 'warning', 'heading jumps from h' + last + ' to h' + lv); last = lv; }
  if (h1 === 0) add(0, 'warning', 'page has no <h1>'); if (h1 > 1) add(0, 'warning', 'page has ' + h1 + ' <h1> headings');
  tags(html, 'input').forEach(function (inp) { var ty = (inp.attrs.type || 'text').toLowerCase(); if (['hidden', 'submit', 'button', 'reset', 'image'].indexOf(ty) >= 0) return; if (!inp.attrs['aria-label'] && !inp.attrs['aria-labelledby'] && !inp.attrs.title && !(inp.attrs.id && new RegExp('<label\\b[^>]*for=["\']?' + inp.attrs.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\'\\s>]', 'i').test(html)) && !/<label\b(?:(?!<\/label>)[\s\S])*$/i.test(html.slice(0, inp.index))) add(inp.index, 'warning', 'form field without a label'); });
  return { ids: ids, links: links, problems: problems };
}
/** check a whole folder; returns {pages, problems:[{file,line,kind,msg}], errors, warnings} */
function checkDir(root) {
  var files = walk(root), rel = function (p) { return path.relative(root, p).split(path.sep).join('/'); }, exists = {}, pages = {}, problems = [];
  files.forEach(function (f) { exists[rel(f)] = true; });
  files.filter(function (f) { return /\.html?$/i.test(f); }).forEach(function (f) { pages[rel(f)] = analyse(fs.readFileSync(f, 'utf8')); });
  Object.keys(pages).forEach(function (pg) {
    pages[pg].problems.forEach(function (p) { problems.push({ file: pg, line: p.line, kind: p.kind, msg: p.msg }); });
    pages[pg].links.forEach(function (l) {
      var u = l.url.trim(); if (!u || /^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(u)) { if (/^javascript:/i.test(u)) problems.push({ file: pg, line: l.line, kind: 'warning', msg: 'javascript: link' }); return; }
      var hash = '', q = u.indexOf('#'); if (q >= 0) { hash = decodeURIComponent(u.slice(q + 1)); u = u.slice(0, q); } u = u.split('?')[0];
      var target = u ? (u[0] === '/' ? u.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(pg), decodeURIComponent(u)))) : pg;
      if (target === '' || /\/$/.test(target) || (exists[target + '/index.html'] && !exists[target])) target = (target.replace(/\/$/, '') ? target.replace(/\/$/, '') + '/' : '') + 'index.html';
      if (!exists[target]) { problems.push({ file: pg, line: l.line, kind: 'error', msg: 'broken link: ' + l.url }); return; }
      if (hash && pages[target] && !pages[target].ids[hash]) problems.push({ file: pg, line: l.line, kind: 'error', msg: 'missing anchor #' + hash + ' in ' + target });
    });
  });
  problems.sort(function (a, b) { return a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line; });
  return { pages: Object.keys(pages).length, problems: problems, errors: problems.filter(function (p) { return p.kind === 'error'; }).length, warnings: problems.filter(function (p) { return p.kind === 'warning'; }).length };
}
module.exports = { analyse: analyse, checkDir: checkDir, attrs: attrs };
