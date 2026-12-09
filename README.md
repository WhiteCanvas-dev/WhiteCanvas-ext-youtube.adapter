**English** | [日本語](README.ja.md)

# YouTube Adapter

Adds video details to YouTube links you register as web bookmarks. It works with the core "Web Bookmarks" extension, which fetches the page title and thumbnail.

## What it does

- Shows the YouTube icon on the bookmark
- Fetches the channel, title, description, view count, and upload date, and shows them in the right panel
- Shows the video length on the thumbnail
- Adds the channel, title, and description to full-text search
- Adds `author:` (channel) and `site:` (site name) to search, for example `site:YouTube`
- When a large thumbnail is needed, uses YouTube's own high-resolution image
- Adds a "Refresh info" button to its section of the right panel. It fetches the details again (such as the view count) and the thumbnail. "Refresh Metadata" in the right-click menu does the same

## How to use

Register a YouTube URL with the Web bookmark button in the icon panel. The details are fetched at that time.

## Settings

Change these under Settings → Extension → YouTube Adapter.

| Setting | What it controls | Default |
|---|---|---|
| View count | How the view count is shown: short (450M views) or all digits (450,123,456 views). It follows the display language, and switching it changes bookmarks you already registered | Short |

## Good to know

- Details are fetched for `youtube.com/watch?v=…` (also with `list=` and other parameters, and on `m.` / `music.`), `youtu.be/…`, `/shorts/…`, `/live/…`, and `/embed/…` links.
- A URL copied without `https://` (such as `youtube.com/watch?v=…`) works too. WhiteCanvas adds `https://` when you register it.
- Bookmarks registered with version 2.4.3 or earlier keep their saved details. The first time this version starts, it moves them to the new names, so they still show in the right panel and `author:` / `site:` still find them.
- View counts saved by version 2.4.4 or earlier are turned back into numbers the first time this version starts. Counts saved as 1.2万回 or 4.5億回 were rounded, so they stay rounded (12,000 / 450,000,000).
- The thumbnail size follows "Normal thumbnail size" under Settings → Thumbnails & previews, like other web bookmarks. The extension-only "Thumbnail size" setting from version 2.4.10 and earlier was removed.
- `author:` and `site:` appear under `ext:` in the search suggestions.
- It needs the "Web Bookmarks" extension. In the Extension panel, it is listed under that extension.

## Source

Start with `manifest.json` and `plugins/main.js`.
