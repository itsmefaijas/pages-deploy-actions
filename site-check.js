#!/usr/bin/env node
'use strict';
/* Usage: node site-check.js [folder] [--strict]   (exit code 1 on errors, or on warnings with --strict) */
var C = require('./lib/check'), args = process.argv.slice(2), dir = args.filter(function (a) { return a[0] !== '-'; })[0] || '.', strict = args.indexOf('--strict') >= 0;
var r = C.checkDir(require('path').resolve(dir));
r.problems.forEach(function (p) { var line = p.file + ':' + p.line + ': ' + p.kind + ': ' + p.msg; if (process.env.GITHUB_ACTIONS) console.log('::' + (p.kind === 'error' ? 'error' : 'warning') + ' file=' + require('path').join(dir, p.file) + ',line=' + p.line + '::' + p.msg); else console.log(line); });
console.log('Checked ' + r.pages + ' page' + (r.pages === 1 ? '' : 's') + ': ' + r.errors + ' error' + (r.errors === 1 ? '' : 's') + ', ' + r.warnings + ' warning' + (r.warnings === 1 ? '' : 's') + '.');
process.exit(r.errors || (strict && r.warnings) ? 1 : 0);
