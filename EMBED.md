# Embedding the uploader

Everything below goes in **one Elementor HTML widget**, placed directly above
the quote form on `/contact-us/`. After this, the uploader is updated by
pushing to git — WordPress is never touched again.

```html
<div id="shopsign-uploader"></div>

<link rel="stylesheet" href="https://synthfy.github.io/shopsign-web/uploader.css">
<script>
  window.SHOPSIGN_UPLOAD = {
    endpoint: "https://script.google.com/macros/s/XXXXXXXX/exec",
    siteKey:  "0xAAAAAAAAAAAAAAAAAA"
  };
</script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
<script src="https://synthfy.github.io/shopsign-web/uploader.js" defer></script>
```

Swap `synthfy.github.io/shopsign-web` for whatever the repo ends up being called.

---

## Which host

**GitHub Pages** — `https://synthfy.github.io/shopsign-web/uploader.js`
Updates go live within a minute of a push. Best while we are still iterating.
Requires the repo to be **public** on a free plan.

**jsDelivr** — `https://cdn.jsdelivr.net/gh/SYNTHFY/shopsign-web@main/uploader.js`
Faster worldwide, but caches a branch for ~12 hours. Once the uploader has
settled, tag releases and pin the tag:
`…/gh/SYNTHFY/shopsign-web@v1.0.0/uploader.js` — then it is immutable and instant.

Recommendation: Pages now, jsDelivr with a pinned tag once it stops changing.

---

## What is safe to make public

| Value | Public? | Why |
|---|---|---|
| `uploader.js` / `uploader.css` | Yes | It runs in the visitor's browser. There is nothing to hide. |
| Turnstile **site key** | Yes | Designed to be public. It is in the page source of every site using Turnstile. |
| Apps Script `/exec` URL | Yes | The browser has to call it, so it is already visible in devtools on the live page. It is **not** a credential. |
| Turnstile **secret key** | **Never** | Apps Script → Project Settings → Script Properties only. |
| Cloudmersive key | **Never** | Script Properties only. |
| WordPress password | **Never** | Nowhere near a repo. |

The endpoint is safe to publish **because the security does not depend on the
URL being unknown.** Anyone who finds it still has to pass Turnstile, and is
still bound by the extension allowlist, the size caps and the hourly rate
limit — all checked server-side. Security by obscurity was never the plan.

---

## Suggested repo layout

```
shopsign-web/            (public)
  uploader.js
  uploader.css
  EMBED.md
  apps-script/
    ShopSign-JobIntake.gs   ← version history for the backend
  README.md
```

Keep `ImranEmpireWiki` private for the truth journal. This repo holds only
front-end code that the browser downloads anyway.

---

## Versioning the Apps Script too

Apps Script keeps its own version history, but it is easier to review in git.
Two options:

- **Manual** — paste the `.gs` into `apps-script/` whenever it changes.
- **clasp** — `npm i -g @google/clasp`, `clasp login`, `clasp clone <scriptId>`,
  then `clasp push` / `clasp pull` keeps the project and the repo in sync.

clasp is worth it if the script is going to keep growing. Manual is fine if it
settles down after launch.
