# Deploying Band Maverick Pro (GitHub Pages + custom domain)

Band Maverick Pro is a fully static app. `index.html` is **generated** from `index.src.html` by
`npm run build` (it precompiles the JSX once instead of in every visitor's browser, §9bh) and
is **committed**, so Pages still serves the repo as-is — no Actions workflow, no Pages
setting changes. Every path is relative, so it serves correctly from a project URL or a root
custom domain with no code changes.

## 1. Turn on GitHub Pages (works today, before you own a domain)

1. Push to `main` (this repo already builds nothing).
2. Repo → **Settings → Pages**.
3. **Source:** *Deploy from a branch* → Branch **`main`**, folder **`/ (root)`** → Save.
4. Wait ~1 min. Your site is live at:
   `https://quantumq1981.github.io/Setlist-Generator-v3.0.1-bandmgtpro/`

That URL is tied to the repo name. For the family's own domain, read §2 first.
(Renaming the repo changes the path the other three apps send charts to: it is written in the family
contract, `chord-sheet-maker/src/family/familyContract.ts`, and in `404.html`. Change those with it.)

## 2. The family's own address: bandmaverickpro.com

The domain belongs to a separate repository, **`quantumq1981/bandmaverickpro.com`**. It publishes a home page and all four
apps together (`/app/` is this one, then `/tabs/`, `/write/`, `/charts/`), because they pass charts to each other through
the browser's own storage and that only works on one shared address. Its README and CLAUDE.md have the steps.

**Never put a domain, or a `CNAME` file:**

- **on this repo** (or any app's repo): that app would move to an address of its own, and every "Open in …" and
  "Save to …" button would stop working;
- **on a `quantumq1981.github.io` repo**: GitHub would then turn every old address into a redirect. Songs are saved in the
  browser per address, so nobody could reach theirs again, and every other project on the account would move too.

This repo's own address keeps working as it is. Links between the apps come from the shared contract
(`FamilyContract.channelUrl`), which knows both layouts. The absolute addresses in `<head>` (`canonical`, `og:*`,
`twitter:image`) stay as they are here; the site's build rewrites them in its copy.

That's the whole deploy. No Actions workflow is required for branch-based Pages, because the
built `index.html` is committed alongside its source. (`.github/workflows/test.yml` only
*checks* PRs — `npm test` plus "committed `index.html` == fresh build"; it deploys nothing.)

## 4. Shipping a release

- **Rebuild:** `npm install` (once — the only devDependency is `@babel/standalone`) then
  `npm run build`, and commit the regenerated `index.html` with the source change. `npm test`
  fails if `index.html` is stale or was edited by hand (`test/build-fresh.test.js`).
- **Bump `SHELL_VERSION` in `sw.js`** (e.g. to the release date). The service worker serves
  the app network-first, so users get a new build on their next load either way; the bump
  retires the old offline copies.
- **Changing a CDN library version** means updating three things together: the `<script>` URL,
  its `integrity` hash (`curl -sS <url> | openssl dgst -sha384 -binary | base64`), and the
  matching entry in `sw.js` `CDN_PRECACHE`. `npm test` (`test/supply-chain.test.js`) fails if
  any of them is missing or a version is not exact.
