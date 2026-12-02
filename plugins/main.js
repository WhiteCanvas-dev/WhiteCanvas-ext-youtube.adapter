var YT_ICON = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
  + '<rect width="24" height="24" rx="4" fill="#FF0000"/>'
  + '<path d="M9.5 7.5v9l7-4.5z" fill="#fff"/>'
  + '</svg>';

// 前の版で保存した再生数（2.4.4 は「450,123,456」、2.4.3 までは「4.5億回」「1.2万回」「999回」）を数字に戻す。
// 「億」「万」の形は丸めてあったので、戻した数字も丸めたまま。読めない値は null（そのまま残す）
function parseOldViewCount(s) {
  var m = /^\s*([\d,]+(?:\.\d+)?)\s*(億|万)?\s*回?\s*$/.exec(String(s));
  if (!m) return null;
  var n = parseFloat(m[1].replace(/,/g, ''));
  if (isNaN(n)) return null;
  if (m[2] === '億') n *= 100000000;
  else if (m[2] === '万') n *= 10000;
  return String(Math.round(n));
}

// URL から動画の ID（11 文字）を見つける。次の形を見分ける（2.4.8。以前は watch?v= の直後と youtu.be だけで、
// v が先頭でない URL・shorts・live は YouTube として扱わなかった）:
//   (www. / m. / music.)youtube.com/watch?…v=ID…（v はどこにあってもよい。list= などが付いていてもよい）
//   youtube.com/shorts/ID・/live/ID・/embed/ID・/v/ID・youtube-nocookie.com/embed/ID・youtu.be/ID
//   https:// の無い形（youtube.com/watch?v=…）も
var YT_HOST = '(?:^|[/.])(?:youtube\\.com|youtube-nocookie\\.com)';
var YT_PATTERNS = [
  new RegExp(YT_HOST + '/watch/?\\?(?:[^#]*&)?v=([a-zA-Z0-9_-]{11})(?![a-zA-Z0-9_-])'),
  new RegExp(YT_HOST + '/(?:shorts|live|embed|v)/([a-zA-Z0-9_-]{11})(?![a-zA-Z0-9_-])'),
  /(?:^|[/.])youtu\.be\/([a-zA-Z0-9_-]{11})(?![a-zA-Z0-9_-])/,
];
function extractYoutubeId(url) {
  var s = String(url || '').replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  for (var i = 0; i < YT_PATTERNS.length; i++) {
    var m = YT_PATTERNS[i].exec(s);
    if (m) return m[1];
  }
  return null;
}

// 情報を取りに行く URL（2.4.8）。登録された URL（list= などの付いたもの・https:// の無いもの）をそのまま使わず、
// いつもこの形で oEmbed とページを取る（https:// の無い URL ではページを取れず、概要・再生数・長さ・サムネイルが入らなかった）
function canonicalUrl(id) {
  return 'https://www.youtube.com/watch?v=' + id;
}

// L サイズサムネ（1280px）の CDN フォールバック候補を提供する。
// OGP の og:image が取得できない、または解像度が低い動画向けに
// YouTube 画像 CDN（i.ytimg.com）の URL を候補として返す。
// コア（thumb.rs）が候補を順に試し、最初にダウンロードできた画像を採用する。
app.hooks.register('web-bookmark:thumbnail-fallback', function (payload) {
  var id = extractYoutubeId(payload && payload.sourceUrl);
  if (!id) return null;
  return {
    candidates: [
      'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg',
      'https://i.ytimg.com/vi/' + id + '/sddefault.jpg',
      'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
    ],
  };
});

// バッジの名前。site: の値もこれと同じ文字列にする（検索の候補はバッジの名前から作るため）
var SITE_NAME = 'YouTube';

app.hooks.register('app-started', function () {
  app.webBookmark.registerSite({ pattern: 'youtube.com', name: SITE_NAME, svgIcon: YT_ICON });
  app.webBookmark.registerSite({ pattern: 'youtu.be',    name: SITE_NAME, svgIcon: YT_ICON });
  migrateMetadataKeys();
  migrateViewCounts();
});

// 2.4.3 までは、メタデータのキーを日本語（サイト名・投稿者 など）で書いていた。キーはデータなので英語にそろえ、
// 右パネルの表示名は manifest の metadataLabels で表示言語に合わせる。書いてある値を 1 回だけ移す（T188）
var OLD_KEYS = { 'サイト名': 'site', '投稿者': 'author', 'タイトル': 'title', '概要': 'description', '再生数': 'views', '投稿日': 'published' };

function migrateMetadataKeys() {
  if (app.storage.get('migrated_english_keys') === '1') return;
  try {
    var PAGE = 500;
    for (var offset = 0; ; offset += PAGE) {
      var items = app.media.search({ mediaType: 'web_bookmark', limit: PAGE, offset: offset });
      for (var i = 0; i < items.length; i++) {
        for (var oldKey in OLD_KEYS) {
          var old = app.metadata.get(items[i].media_id, oldKey);
          if (old === null || old === undefined) continue;
          app.metadata.set(items[i].media_id, OLD_KEYS[oldKey], old);
          app.metadata.remove(items[i].media_id, oldKey);
        }
      }
      if (items.length < PAGE) break;
    }
    app.storage.set('migrated_english_keys', '1');
  } catch (e) {
    // 失敗したら次の起動でやり直す（印を付けない）
    console.error('[youtube.adapter] metadata key migration failed: ' + e);
  }
}

// 2.4.5 から、再生数は数字（450123456）で保存し、形（4.5億 回 / 450M views・すべての桁）は右パネルが出すときに
// 設定と表示言語で決める（manifest の metadataLabels の format。T190）。前の版で保存した値を 1 回だけ数字に移す
function migrateViewCounts() {
  if (app.storage.get('migrated_view_digits') === '1') return;
  try {
    var PAGE = 500;
    for (var offset = 0; ; offset += PAGE) {
      var items = app.media.search({ mediaType: 'web_bookmark', limit: PAGE, offset: offset });
      for (var i = 0; i < items.length; i++) {
        var old = app.metadata.get(items[i].media_id, 'views');
        if (old === null || old === undefined || /^\d+$/.test(String(old))) continue;
        var n = parseOldViewCount(old);
        if (n !== null) app.metadata.set(items[i].media_id, 'views', n);
      }
      if (items.length < PAGE) break;
    }
    app.storage.set('migrated_view_digits', '1');
  } catch (e) {
    // 失敗したら次の起動でやり直す（印を付けない）
    console.error('[youtube.adapter] view count migration failed: ' + e);
  }
}

// 動画の情報を取って書く。登録のとき・右クリックの「メタデータを再取得」・右パネルのボタンから同じ処理を呼ぶ（T191）
function fetchDetails(mediaId, sourceUrl) {
  var id = extractYoutubeId(sourceUrl);
  if (!id) return;
  var url = canonicalUrl(id);
  app.metadata.set(mediaId, '_web_content_type', 'video');

  var thumbSize = app.settings.get('thumb_size') || 480;

  // oEmbed で投稿者・タイトルを取得
  try {
    var oembed = app.http.get(
      'https://www.youtube.com/oembed?url=' + encodeURIComponent(url) + '&format=json'
    );
    if (oembed.ok) {
      var data = JSON.parse(oembed.body);
      // site: の値はバッジの名前と同じ文字列にする（oEmbed の provider_name ではなく）
      app.metadata.set(mediaId, 'site', SITE_NAME);
      if (data.author_name)   app.metadata.set(mediaId, 'author', data.author_name);
      if (data.title)         app.metadata.set(mediaId, 'title', data.title);
    }
  } catch (e) {
    console.error('[youtube.adapter] oEmbed error: ' + e);
  }

  // YouTube ページから概要・再生数・投稿日を取得
  try {
    var page = app.http.get(url);
    if (page.ok) {
      var body = page.body;

      // フル概要（ytInitialData の shortDescription）
      var dm = body.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
      if (dm && dm[1]) {
        var desc = dm[1]
          .replace(/\\n/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\')
          .replace(/\\u([\da-fA-F]{4})/g, function(_, h) {
            return String.fromCharCode(parseInt(h, 16));
          });
        app.metadata.set(mediaId, 'description', desc);
      } else {
        // フォールバック: og:description
        var om = body.match(/property=["']og:description["'][^>]+content=["']([^"']*)/);
        if (!om) om = body.match(/content=["']([^"']*)["'][^>]+property=["']og:description/);
        if (om && om[1]) {
          app.metadata.set(mediaId, 'description', om[1]
            .replace(/&#39;/g, "'").replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
        }
      }

      // 再生数（ytInitialData の viewCount）
      var vm = body.match(/"viewCount":"(\d+)"/);
      if (vm && vm[1]) {
        app.metadata.set(mediaId, 'views', vm[1]);
      }

      // 投稿日（meta itemprop="datePublished"）
      var pm = body.match(/itemprop=["']datePublished["'][^>]+content=["']([^"']+)/);
      if (!pm) pm = body.match(/content=["']([^"']+)["'][^>]+itemprop=["']datePublished/);
      if (pm && pm[1]) {
        // "2024-01-15" → "2024/01/15"、"2024-01-15T12:34:56+09:00" → "2024/01/15 12:34"
        var dp = pm[1].match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
        var dateStr = dp
          ? dp[1] + '/' + dp[2] + '/' + dp[3] + (dp[4] && dp[5] ? ' ' + dp[4] + ':' + dp[5] : '')
          : pm[1];
        app.metadata.set(mediaId, 'published', dateStr);
      }

      // 動画時間（ytInitialData の lengthSeconds → ext_video_detail に保存してサムネに表示）
      var lm = body.match(/"lengthSeconds":"(\d+)"/);
      if (lm && lm[1]) {
        app.media.setDuration(mediaId, parseInt(lm[1], 10));
      }

      // サムネイル再取得（設定サイズを適用）
      try {
        app.webBookmark.refetchMeta(mediaId, { thumbSize: thumbSize });
      } catch (_) {}
    }
  } catch (e) {
    console.error('[youtube.adapter] page fetch error: ' + e);
  }

  // 全文検索インデックスに登録（投稿者・タイトル・概要を対象）
  try {
    var searchParts = [];
    var author = app.metadata.get(mediaId, 'author');
    var title  = app.metadata.get(mediaId, 'title');
    var desc   = app.metadata.get(mediaId, 'description');
    if (author) searchParts.push(author);
    if (title)  searchParts.push(title);
    if (desc)   searchParts.push(desc);
    if (searchParts.length > 0) {
      app.extSearchText.add(mediaId, searchParts.join(' '));
    }
  } catch (e) {
    console.error('[youtube.adapter] extSearchText error: ' + e);
  }
  writeRefreshButton(mediaId);
}

function isYoutubeUrl(url) {
  return extractYoutubeId(url) !== null;
}

// 右パネルの自分の欄に「情報を取り直す」のボタンを置く。保存する HTML なので文言は日英の両方を入れ、
// panel.css が表示言語（<html lang>）に合わせて片方を隠す。押すと preview-action が来る（T191）
var REFRESH_BUTTON = '<button type="button" class="yt-refresh" data-action="refresh">'
  + '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>'
  + '<span class="yt-refresh__ja">情報を取り直す</span><span class="yt-refresh__en">Refresh info</span></button>';

function writeRefreshButton(mediaId) {
  app.metadata.set(mediaId, 'refresh', REFRESH_BUTTON, { isHtml: true });
}

app.hooks.register('web-bookmark:registered', function (payload) {
  if (!isYoutubeUrl(payload.sourceUrl)) return;
  fetchDetails(payload.mediaId, payload.sourceUrl);
});

// 右クリック「メタデータを再取得」（web-bookmark が Web ブックマークに出す）。Web ブックマークの media-indexed は
// これでしか来ない（スキャンは Web ブックマークを対象にしない）ので、再スキャンのたびに通信が飛ぶことはない
app.hooks.register('media-indexed', function (payload) {
  if (payload.mediaType !== 'web_bookmark') return;
  var item = app.media.get(payload.mediaId);
  if (!item || !isYoutubeUrl(item.source_url)) return;
  fetchDetails(payload.mediaId, item.source_url);
});

// 右パネルのボタン
app.hooks.register('preview-action', function (payload) {
  if (payload.extensionId !== 'youtube.adapter' || payload.action !== 'refresh' || !payload.mediaId) return;
  var item = app.media.get(payload.mediaId);
  if (!item || !isYoutubeUrl(item.source_url)) return;
  fetchDetails(payload.mediaId, item.source_url);
});
