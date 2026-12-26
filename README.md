# Reddit Yorum Temizleyici (Reddit Comment Cleaner)

A Firefox extension that filters and bulk-deletes your old Reddit comments and, optionally, posts.

## About
Removing years of old Reddit comments one by one is tedious. This extension lists them, lets you choose what to keep and deletes the rest. It has no server of its own: everything runs in your browser.

The interface is currently in Turkish.

## Features
- Uses your existing Reddit browser session and never asks for your password.
- Age and score filters, preview with checkboxes, JSON backup.
- Optionally overwrites comments with "." before deleting them.
- Sends requests only to old.reddit.com.

## Try it on desktop
1. Open `about:debugging#/runtime/this-firefox`.
2. Click "Load Temporary Add-on" and select `manifest.json`.
3. Log in at old.reddit.com and reload the page.
4. Click **Yorum Temizleyici** (bottom right), then **Tara** (Scan).

## Permanent install and Android
Zip the files (the contents, not the folder) and get the package signed at addons.mozilla.org.
If you publish your own version, change `gecko.id` in `manifest.json`.

## Warnings
- Deletion cannot be undone.
- Fast requests may get you rate limited or get your account flagged.
- Not yet tested on a real account.
- Not affiliated with or endorsed by Reddit.

## License
MIT
