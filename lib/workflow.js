/* Builds a GitHub Pages workflow (YAML) from a few choices. Browser: window.Workflow. Node: require('./lib/workflow'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Workflow = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PM = { npm: { install: 'npm ci', run: 'npm run', cache: 'npm' }, pnpm: { install: 'pnpm install --frozen-lockfile', run: 'pnpm run', cache: 'pnpm' }, yarn: { install: 'yarn install --frozen-lockfile', run: 'yarn', cache: 'yarn' } };
  var PRESETS = { plain: { kind: 'static', dir: '.' }, docs: { kind: 'static', dir: 'docs' }, vite: { kind: 'node', out: 'dist', build: 'build' }, react: { kind: 'node', out: 'build', build: 'build' }, astro: { kind: 'node', out: 'dist', build: 'build' }, next: { kind: 'node', out: 'out', build: 'build' }, eleventy: { kind: 'node', out: '_site', build: 'build' }, jekyll: { kind: 'jekyll', dir: '.' } };
  function clean(p, d) { p = String(p == null ? '' : p).trim().replace(/\\/g, '/').replace(/^\.\/(?=.)/, '').replace(/\/+$/, ''); return /^[\w.@\/-]+$/.test(p) && !/(^|\/)\.\.(\/|$)/.test(p) ? p : d; }
  function branch(b) { b = String(b || '').trim(); return /^[\w.\/-]{1,100}$/.test(b) ? b : 'main'; }
  function cron(c) { c = String(c || '').trim(); return /^([\d*\/,-]+\s+){4}[\d*\/,-]+$/.test(c) ? c : ''; }
  function q(s) { return /^[\w.\/-]+$/.test(s) ? s : JSON.stringify(s); }
  /** o: {kind: static|node|jekyll, dir, out, build, pm, node, branch, check, strict, base, orphans, schedule, manual, cname} */
  function build(o) {
    o = o || {}; var kind = ['static', 'node', 'jekyll'].indexOf(o.kind) >= 0 ? o.kind : 'static', br = branch(o.branch), pm = PM[o.pm] || PM.npm, nodeV = /^\d{2}$/.test(String(o.node || '')) ? String(o.node) : '22';
    var dir = clean(o.dir, '.'), out = kind === 'node' ? clean(o.out, 'dist') : kind === 'jekyll' ? '_site' : dir, script = /^[\w:.-]{1,40}$/.test(o.build || '') ? o.build : 'build', sch = cron(o.schedule), cname = /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(o.cname || '') ? o.cname.toLowerCase() : '';
    var base = /^\/[\w.\/-]*\/$/.test(o.base || '') ? o.base : '', L = [];
    L.push('# ' + ({ static: 'Publish the "' + dir + '" folder', node: 'Build with ' + (o.pm || 'npm') + ' and publish "' + out + '"', jekyll: 'Build with Jekyll and publish' })[kind] + ' to GitHub Pages.');
    L.push('# Save as .github/workflows/pages.yml, then in Settings → Pages choose "GitHub Actions" as the source.');
    if (o.check) L.push('# The check step needs site-check.js and lib/check.js from github.com/itsmefaijas/pages-deploy-actions in your repository.');
    L.push('name: Deploy to GitHub Pages', 'on:', '  push:', '    branches: [' + q(br) + ']');
    if (o.manual !== false) L.push('  workflow_dispatch:');
    if (sch) L.push('  schedule:', '    - cron: "' + sch + '"');
    L.push('permissions:', '  contents: read', '  pages: write', '  id-token: write', 'concurrency:', '  group: pages', '  cancel-in-progress: false', 'jobs:', '  build:', '    runs-on: ubuntu-latest', '    steps:', '      - uses: actions/checkout@v4');
    if (kind === 'node' || o.check) { L.push('      - uses: actions/setup-node@v4', '        with:', '          node-version: ' + nodeV); if (kind === 'node') L.push('          cache: ' + pm.cache); }
    if (kind === 'node' && o.pm === 'pnpm') L.splice(L.indexOf('      - uses: actions/setup-node@v4'), 0, '      - uses: pnpm/action-setup@v4');
    if (kind === 'node') L.push('      - run: ' + pm.install, '      - run: ' + pm.run + ' ' + script);
    L.push('      - uses: actions/configure-pages@v5');
    if (kind === 'jekyll') L.push('      - uses: actions/jekyll-build-pages@v1', '        with:', '          source: ' + q(dir), '          destination: ./_site');
    if (cname) L.push('      - run: echo ' + cname + ' > ' + q(out) + '/CNAME');
    if (o.check) L.push('      - run: node site-check.js ' + q(out) + (base ? ' --base ' + base : '') + (o.orphans ? ' --orphans' : '') + (o.strict ? ' --strict' : ''));
    L.push('      - uses: actions/upload-pages-artifact@v3', '        with:', '          path: ' + q(out));
    L.push('  deploy:', '    needs: build', '    runs-on: ubuntu-latest', '    environment:', '      name: github-pages', '      url: ${{ steps.deployment.outputs.page_url }}', '    steps:', '      - id: deployment', '        uses: actions/deploy-pages@v4');
    return L.join('\n') + '\n';
  }
  return { build: build, PRESETS: PRESETS, cron: cron, clean: clean };
});
