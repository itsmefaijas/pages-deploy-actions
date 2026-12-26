# Pages Deploy Actions

Ready-to-copy GitHub Actions workflows for static websites, plus a small zero-dependency checker that catches broken links and common accessibility mistakes before your visitors do.

**Live demo:** https://itsmefaijas.github.io/pages-deploy-actions/ (the sample site in `site/`)

## What is inside

| File | What it does |
|---|---|
| `workflows/deploy-pages.yml` | Publishes a folder (`site`, `docs`, `.`…) to GitHub Pages on every push to `main` |
| `workflows/build-and-deploy-node.yml` | Runs `npm ci` and `npm run build`, then publishes the build folder |
| `workflows/site-check.yml` | Runs `site-check.js` on every push and pull request, with errors shown on the right line |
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
```

It looks for:

- **Errors:** broken internal links and missing files, missing `#anchors`, images without `alt`, pages without `lang` or `<title>`, duplicate `id`s
- **Warnings:** heading jumps (h1 → h3), no or several `<h1>`, form fields without a label, `target="_blank"` without `rel="noopener"`, missing viewport meta, `javascript:` links

Outside GitHub it prints `file:line: kind: message`; inside GitHub Actions it prints annotations, so problems show on the pull request.

## License

MIT © Faijas Thacharakkal
