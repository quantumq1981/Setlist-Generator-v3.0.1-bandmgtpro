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

That URL is tied to the repo name. A custom domain is possible, but read §2 first.
(Renaming the repo changes the path the other three apps send charts to: it is written in the family
contract, `chord-sheet-maker/src/family/familyContract.ts`, and in `404.html`. Change those with it.)

## 2. A custom domain: put it on ALL FOUR apps, never on this repo alone

Band Maverick Pro, Chord Sheet Maker, Chord Sheet Maker Pro and Tab Translator Pro pass charts to each
other through the browser's own storage. That only works while all four are on **one address**
(today `quantumq1981.github.io`). A domain set in *this* repo's Pages settings, or a `CNAME` file
here, would move Band Maverick Pro to its own address: every "Open in …" button would stop working, and
the songs saved in each browser would stay behind at the old address.

So the domain goes on the **user site**, which every project site then follows:

1. **Before anything else, tap 💾 Backup in Band Maverick Pro on each device.** A new address starts with
   empty storage; ↩ Restore on the new address brings the band back. (Pro and Chord Sheet Maker
   have their own Back up buttons.)
2. Create a public repo named exactly **`quantumq1981.github.io`** with a small `index.html` (a home
   page linking the four apps; today that address is a 404).
3. At the registrar, for the apex and `www`:

   | Type  | Host | Value |
   |-------|------|-------|
   | A     | @    | 185.199.108.153 |
   | A     | @    | 185.199.109.153 |
   | A     | @    | 185.199.110.153 |
   | A     | @    | 185.199.111.153 |
   | CNAME | www  | quantumq1981.github.io. |

4. In **that repo**: Settings → Pages → Custom domain → your domain; wait for the DNS check, then tick
   **Enforce HTTPS** (free certificate, up to ~24 h).
5. The four apps are then at `https://<your-domain>/<repo name>/`, and GitHub redirects the old
   addresses. Don't add a `CNAME` file or a custom domain to any of the four app repos.

## 3. After the domain is live — update absolute URLs

Swap `https://quantumq1981.github.io/` → `https://<your-domain>/` (keep the repo name in the path):

- `index.src.html` `<head>` — `canonical`, `og:url`, `og:image`, `twitter:image` (a comment marks
  the block), then `npm run build`.
- `about.html` `<head>` — the same four lines (its public introduction; no build).
- Nothing in `404.html`: it sends visitors to this app's own path on any address.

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
