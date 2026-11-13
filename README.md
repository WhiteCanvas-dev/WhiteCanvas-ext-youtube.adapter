**English** | [日本語](README.ja.md)

# YouTube Adapter

Adds video details to YouTube links you register as web bookmarks. It works with the core "Web ブックマーク登録" (Web bookmark) extension, which fetches the page title and thumbnail.

## What it does

- Shows the YouTube icon on the bookmark
- Fetches the channel, title, description, view count, and upload date, and shows them in the right panel
- Shows the video length on the thumbnail
- Adds the channel, title, and description to full-text search
- Adds `author:` (channel) and `site:` (site name) to search, for example `site:YouTube`
- When a large thumbnail is needed, uses YouTube's own high-resolution image

## How to use

Register a YouTube URL with the Web bookmark button in the icon panel. The details are fetched at that time.

## Settings

Change these under Settings → Extension → YouTube Adapter.

| Setting | What it controls | Default |
|---|---|---|
| Thumbnail size | The size of the thumbnail saved when you register: 240 / 480 / 720 / 1280 px | Medium (480px) |

## Good to know

- Details are fetched for `youtube.com/watch?v=…` and `youtu.be/…` links.
- Bookmarks registered with version 2.4.3 or earlier keep their saved details. The first time this version starts, it moves them to the new names, so they still show in the right panel and `author:` / `site:` still find them. View counts saved by those versions keep their old format (for example 1.2万回).
- `author:` and `site:` appear under `ext:` in the search suggestions.
- It needs the "Web ブックマーク登録" extension. In the Extension panel, it is listed under that extension.

## Source

Start with `manifest.json` and `plugins/main.js`.
