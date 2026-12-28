(function () {
  'use strict';
  var W = window.Workflow, SC = window.SiteCheck, $ = function (id) { return document.getElementById(id); }, KEY = 'pages-deploy-choices', last = null, lastFiles = null;
  var FILES = [['deploy-pages.yml', 'Publish a folder on every push'], ['check-and-deploy.yml', 'Check the folder, then publish it'], ['build-and-deploy-node.yml', 'npm ci, npm run build, then publish'], ['jekyll-deploy.yml', 'Build a Jekyll site and publish it'], ['site-check.yml', 'Check on every push and pull request'], ['weekly-link-check.yml', 'Check outside links every Monday']];
  function kind() { return document.querySelector('[name=kind]:checked').value; }
  function opts() { var s = $('sched').value; return { kind: kind(), dir: $('dir').value, out: $('out').value, build: $('build').value, pm: $('pm').value, node: $('node').value, branch: $('branch').value, check: $('check').checked, strict: $('strict').checked, orphans: $('orphans').checked, base: $('base').value.trim(), cname: $('cname').value.trim(), schedule: s === 'custom' ? $('cron').value : s, manual: $('manual').checked, custom: s === 'custom' }; }
  function setAll(o) { if (!o) return; ['dir', 'out', 'build', 'pm', 'node', 'branch', 'base', 'cname'].forEach(function (k) { if (o[k] != null) $(k).value = o[k]; }); ['check', 'strict', 'orphans', 'manual'].forEach(function (k) { if (o[k] != null) $(k).checked = !!o[k]; }); if (o.kind) document.querySelector('[name=kind][value=' + o.kind + ']').checked = true; if (o.custom) { $('sched').value = 'custom'; $('cron').value = o.schedule || ''; } else if (o.schedule != null) $('sched').value = o.schedule; }
  function draw() {
    var o = opts(), k = o.kind; $('fOut').hidden = $('nodeOpts').hidden = k !== 'node'; $('fDir').querySelector('span').textContent = k === 'jekyll' ? 'Jekyll source folder' : k === 'node' ? 'Project folder' : 'Folder to publish'; $('fDir').hidden = k === 'node';
    $('cron').hidden = $('sched').value !== 'custom'; $('cronNote').textContent = $('sched').value === 'custom' && o.schedule && !W.cron(o.schedule) ? 'That is not a cron line yet: five parts, like 0 6 * * 1.' : $('sched').value ? 'Times are in UTC.' : '';
    $('pmNote').textContent = o.pm === 'pnpm' ? 'Adds the pnpm team\'s setup action.' : '';
    $('strict').disabled = $('orphans').disabled = !o.check; $('yaml').textContent = W.build(o);
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  try { setAll(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  if (location.hash.indexOf('#make=') === 0) { try { setAll(JSON.parse(decodeURIComponent(location.hash.slice(6)))); } catch (e) {} }
  $('preset').onchange = function () { var p = W.PRESETS[this.value]; document.querySelector('[name=kind][value=' + p.kind + ']').checked = true; if (p.dir) $('dir').value = p.dir; if (p.out) $('out').value = p.out; if (p.build) $('build').value = p.build; draw(); };
  $('make').addEventListener('input', draw); $('make').addEventListener('change', draw);
  function say(t) { $('msg').textContent = t; }
  function copyText(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { say(ok); }, function () { say('Select the text and copy it.'); }); }
  function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  $('copy').onclick = function () { copyText($('yaml').textContent, 'Copied. Paste it into .github/workflows/pages.yml in your repository.'); };
  $('dl').onclick = function () { download('pages.yml', $('yaml').textContent, 'text/yaml'); };
  $('share').onclick = function () { copyText(location.href.split('#')[0] + '#make=' + encodeURIComponent(JSON.stringify(opts())), 'Link copied. It opens this page with the same choices.'); };
  draw();

  // ready-made files
  FILES.forEach(function (f) { var tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td'), l = document.createElement('a'), c = document.createElement('button'); l.href = 'workflows/' + f[0]; l.textContent = f[0]; a.appendChild(l); a.appendChild(document.createElement('br')); a.appendChild(document.createTextNode(f[1])); c.type = 'button'; c.className = 'mini'; c.textContent = 'Copy'; c.onclick = function () { fetch('workflows/' + f[0]).then(function (r) { return r.text(); }).then(function (t) { return navigator.clipboard.writeText(t); }).then(function () { c.textContent = 'Copied'; }, function () { c.textContent = 'Open the link'; }); }; b.appendChild(c); tr.appendChild(a); tr.appendChild(b); $('wf').appendChild(tr); });

  // in-browser check
  function readText(f) { return f.text ? f.text() : new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsText(f); }); }
  function readFiles(list) {
    var arr = Array.prototype.slice.call(list), files = {}, root = arr.length && arr[0].webkitRelativePath ? arr[0].webkitRelativePath.split('/')[0] + '/' : '';
    return Promise.all(arr.map(function (f) { var p = (f.webkitRelativePath || f.name).replace(root, ''); if (/(^|\/)(\.git|node_modules)\//.test(p)) return null; return /\.html?$/i.test(p) ? readText(f).then(function (t) { files[p] = t; }) : (files[p] = f.size, null); })).then(function () { return files; });
  }
  function show() {
    if (!lastFiles) return; var r = SC.checkFiles(lastFiles, { base: $('cbase').value.trim(), orphans: $('corph').checked }), warn = $('cwarn').checked; last = r;
    $('sum').innerHTML = ''; [[r.pages, 'pages'], [r.errors, 'errors'], [r.warnings, 'warnings']].forEach(function (x) { var d = document.createElement('div'); d.innerHTML = '<b></b><span></span>'; d.firstChild.textContent = x[0]; d.lastChild.textContent = x[1]; if (x[1] === 'errors' && x[0]) d.className = 'bad'; $('sum').appendChild(d); });
    var tb = $('res').querySelector('tbody'); tb.textContent = ''; var rows = r.problems.filter(function (p) { return warn || p.kind === 'error'; });
    rows.forEach(function (p) { var tr = document.createElement('tr'); [p.file + ':' + p.line, p.msg, p.kind].forEach(function (v, i) { var td = document.createElement('td'); td.textContent = v; if (i === 2) td.className = p.kind === 'error' ? 'error' : 'muted'; tr.appendChild(td); }); tb.appendChild(tr); });
    $('res').hidden = !rows.length; $('resAct').hidden = false;
    if (!r.pages) { var d = document.createElement('p'); d.className = 'note'; d.textContent = 'No HTML pages in that folder. Choose the folder that holds index.html.'; $('sum').appendChild(d); }
    else if (!r.problems.length) { var g = document.createElement('p'); g.className = 'note'; g.textContent = 'No problems found. Your site is ready to publish.'; $('sum').appendChild(g); }
  }
  function load(list) { $('sum').textContent = 'Checking…'; readFiles(list).then(function (f) { lastFiles = f; show(); }); }
  $('folder').onchange = function () { if (this.files.length) load(this.files); };
  ['cbase', 'corph', 'cwarn'].forEach(function (id) { $(id).addEventListener('input', show); $(id).addEventListener('change', show); });
  $('again').onclick = show;
  $('csv').onclick = function () { if (!last) return; var q = function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }; download('site-check.csv', 'file,line,kind,message\n' + last.problems.map(function (p) { return [p.file, p.line, p.kind, p.msg].map(q).join(','); }).join('\n') + '\n', 'text/csv'); };
  var dz = $('drop'); ['dragover', 'dragenter'].forEach(function (e) { dz.addEventListener(e, function (ev) { ev.preventDefault(); dz.classList.add('over'); }); }); ['dragleave', 'drop'].forEach(function (e) { dz.addEventListener(e, function () { dz.classList.remove('over'); }); });
  dz.addEventListener('drop', function (ev) { ev.preventDefault(); if (ev.dataTransfer.files.length) load(ev.dataTransfer.files); });
})();
