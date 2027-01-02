# Pages Deploy Actions

Ready-to-copy GitHub Actions workflows for static websites, plus a small zero-dependency checker that catches broken links and common accessibility mistakes before your visitors do.

**Live:** https://itsmefaijas.github.io/pages-deploy-actions/ has a **workflow maker** (pick your kind of site, folder, branch, schedule and custom domain, then copy or download `pages.yml`) and a **site checker that runs in your browser** (choose a folder, see every problem with its file and line, download the list as CSV). The sample site is in `site/`.

## What is inside

| File | What it does |
|---|---|
| `workflows/deploy-pages.yml` | Publishes a folder (`site`, `docs`, `.`…) to GitHub Pages on every push to `main` |
| `workflows/build-and-deploy-node.yml` | Runs `npm ci` and `npm run build`, then publishes the build folder |
| `workflows/check-and-deploy.yml` | Checks the folder with `site-check.js` and publishes it only when the check passes |
| `workflows/jekyll-deploy.yml` | Builds a Jekyll site with GitHub's own action and publishes it |
| `workflows/site-check.yml` | Runs `site-check.js` on every push and pull request, with errors shown on the right line |
| `workflows/weekly-link-check.yml` | Every Monday, checks the site and its links to other websites |
| `site-check.js` + `lib/check.js` | The checker, plain Node.js with no packages |

## Use the workflows

1. Copy the workflow you want from `workflows/` into `.github/workflows/` in your repository.
2. Set `SITE_DIR` (or `OUT_DIR`) at the top of the file.
3. In Settings → Pages, set the source to **GitHub Actions**.

The workflows only use GitHub's own actions (`actions/checkout`, `actions/setup-node`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`). Check their pages now and then for newer major versions.

## The site checker

```bash
node site-check.js site            # errors fail the run
node site-check.js site --strict   # warnings fail it too
node site-check.js site --base /my-repo/ --orphans --ignore drafts/
node site-check.js site --external # also check links to other websites
node site-check.js site --json     # machine-readable result
```

`--base` is for project sites (`https://you.github.io/my-repo/`), so links that start with `/my-repo/` are checked and links that start with `/` alone are flagged.

It looks for:

- **Errors:** broken internal links and missing files (also in `srcset`, `video` posters and `source`), missing `#anchors`, links outside a project site's path, images without `alt`, pages without `lang` or `<title>`, duplicate `id`s, and with `--external` dead links to other sites
- **Warnings:** heading jumps (h1 → h3), no or several `<h1>`, form fields (inputs, selects, text areas) without a label, links and buttons with no text, iframes without a title, `target="_blank"` without `rel="noopener"`, missing viewport or description meta, pages with the same title, files over 1 MB, `javascript:` links and, with `--orphans`, pages nothing links to

Outside GitHub it prints `file:line: kind: message`; inside GitHub Actions it prints annotations, so problems show on the pull request.

## License

MIT © Faijas · AutoTechServe
