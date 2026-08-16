# Stock Ledger — offline inventory app

A materials inventory tracker that installs like a real app on laptop and
phone, and works with **zero internet connection** once installed. All data
is stored locally on each device (in the browser's IndexedDB) — nothing is
sent anywhere.

## Why hosting is needed once

Browsers only allow "installable, offline-capable" behavior (the service
worker that caches the app) for pages loaded over `https://` or `localhost`
— not for a file opened directly from disk. So you need to put these files
somewhere reachable by a URL *once*. After that first visit, the app is
fully cached and works offline forever, including if you turn on airplane
mode.

Pick whichever is easiest for you:

**Easiest — GitHub Pages (free, ~5 minutes)**
1. Create a new GitHub repository and upload all the files in this folder.
2. In the repo, go to Settings → Pages → set source to the main branch.
3. GitHub gives you a URL like `https://yourname.github.io/stock-ledger/`.
4. Visit it once on each device — see "Install" steps below.

**Also easy — Netlify Drop**
1. Go to https://app.netlify.com/drop
2. Drag this whole folder onto the page. It gives you a live URL instantly.
3. Visit that URL once on each device.

**Local network / no internet at all, ever**
If you never want this app to touch the internet, run a tiny local server
on one computer and connect to it over your office Wi-Fi/LAN:
```
cd stock-ledger-app
python3 -m http.server 8080
```
Then on that computer and any phone/laptop on the same network, visit
`http://<that-computer's-local-IP>:8080`. (Note: service workers require
`localhost` or HTTPS, so on other devices over plain HTTP the install/offline
caching may not activate — this option is best for the one machine running
the server.)

## Installing on each device (after the URL loads once)

**Laptop (Chrome / Edge)**
- Visit the URL. Click the install icon (⊕ or a computer icon) in the
  address bar, or the browser menu → "Install Stock Ledger".

**iPhone / iPad (Safari)**
- Visit the URL. Tap the Share icon → "Add to Home Screen".

**Android (Chrome)**
- Visit the URL. Tap the menu (⋮) → "Install app" or "Add to Home screen".

Once installed, open it from your home screen / app list like any other
app — no browser bar, no internet required.

## Sharing data between your team

Because this app has zero network dependency, there's no automatic
real-time sync between devices — that's the trade-off for true offline
operation. Instead, use the **Export to Excel** / **Import** buttons at
the bottom of the app:
- **Export to Excel** saves a `.csv` file with every material, category,
  and quantity — it opens directly in Excel (or Google Sheets, Numbers,
  etc.) for viewing, printing, or editing outside the app.
- **Import** reads that same file back in on another device. You can
  choose to merge it with what's already there, or replace it entirely.

Send the exported file over email, AirDrop, USB, a shared drive, or
whatever you already use — the app itself never needs to be online.

## Files in this folder
- `index.html`, `styles.css`, `app.js` — the app
- `manifest.json` — makes it installable
- `service-worker.js` — caches everything for offline use
- `icons/` — app icons
