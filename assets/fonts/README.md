# Bundled fonts

`NotoSans-ascii.ttf` is Noto Sans Regular, subset to the 95 printable ASCII
characters (U+0020 to U+007E). 15 KB rather than 450 KB, because the only text
ever rendered through it is the evidence watermark, `somossha.me / <hex id>`.

It is here because **Vercel's serverless runtime ships no font files at all**.
sharp carries fontconfig, pango, harfbuzz and freetype, so text rendering works,
but with no font on disk every glyph falls back to `.notdef` and the watermark
burns in as a row of tofu boxes. That went unnoticed through six sessions.

The subset was cut by Google Fonts itself:

```
curl -A "Mozilla/5.0" "https://fonts.googleapis.com/css?family=Noto+Sans&text=<url-encoded ASCII 32..126>"
```

which answers with a `format('truetype')` URL. A different user agent gets EOT or
WOFF, and freetype wants the TrueType.

Subsetting is a real constraint, not free: **anything outside printable ASCII
renders as tofu again**. `lib/evidence.ts` therefore strips the watermark text to
ASCII before drawing it, and self-checks the renderer at cold start.

Licence: SIL Open Font License 1.1, `OFL.txt`, which the licence requires to
travel with the font.
