#!/usr/bin/env node
'use strict';
/* Usage: node site-check.js [folder] [options]
   --strict          warnings fail the run too
   --base /repo/     the path your site lives under on a project site (for links that start with /)
   --orphans         warn about pages no other page links to
   --ignore a/,b/    skip files under these folders
   --external        also check links to other websites (needs Node 18+ and the internet)
   --json            print the result as JSON
   Exit code 1 on errors (or on warnings with --strict). */
var C = require('./lib/check'), path = require('path'), args = process.argv.slice(2);
function opt(n) { var i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; }
var vals = ['--base', '--ignore'].map(opt), dir = args.filter(function (a, i) { return a[0] !== '-' && vals.indexOf(a) < 0 && !/^--(base|ignore)$/.test(args[i - 1] || ''); })[0] || '.', strict = args.indexOf('--strict') >= 0, json = args.indexOf('--json') >= 0;
var r = C.checkDir(path.resolve(dir), { base: opt('--base'), orphans: args.indexOf('--orphans') >= 0, ignore: (opt('--ignore') || '').split(',').map(function (s) { return s.trim(); }) });
function print(p) { if (process.env.GITHUB_ACTIONS) console.log('::' + (p.kind === 'error' ? 'error' : 'warning') + ' file=' + path.join(dir, p.file) + ',line=' + p.line + '::' + p.msg); else console.log(p.file + ':' + p.line + ': ' + p.kind + ': ' + p.msg); }
(async function () {
  if (args.indexOf('--external') >= 0) { var bad = await C.checkExternal(r.external); bad.forEach(function (b) { r.problems.push({ file: b.file, line: b.line, kind: 'error', msg: 'dead link to another site (' + b.status + '): ' + b.url }); r.errors++; }); r.externalChecked = new Set(r.external.map(function (e) { return e.url; })).size; }
  if (json) { delete r.external; console.log(JSON.stringify(r, null, 2)); }
  else { r.problems.forEach(print); console.log('Checked ' + r.pages + ' page' + (r.pages === 1 ? '' : 's') + (r.externalChecked != null ? ' and ' + r.externalChecked + ' outside link' + (r.externalChecked === 1 ? '' : 's') : '') + ': ' + r.errors + ' error' + (r.errors === 1 ? '' : 's') + ', ' + r.warnings + ' warning' + (r.warnings === 1 ? '' : 's') + '.'); }
  process.exit(r.errors || (strict && r.warnings) ? 1 : 0);
})();
