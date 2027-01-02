/** 落地页各组件共用的基础样式。 */
export let 落地页基础样式 = `* { box-sizing: border-box; }
h1, h2, h3, h4, h5, p, ol, ul, blockquote { margin: 0; }
p { text-wrap: pretty; }
ol { padding: 0; list-style: none; }
a { color: inherit; }
h2 { font: 900 42px/1.2 var(--落地-正文字体); letter-spacing: -.02em; }
`

/** 落地页整体与右上角极简入口样式。 */
export let 落地页全体样式 = `:host { display: block; min-height: 100vh; background: var(--落地-纸面); color: var(--落地-文字); font: 400 17px/1.7 var(--落地-正文字体); }

.corner-tools { position: fixed; top: 22px; right: var(--落地-页边); z-index: 30; display: flex; align-items: center; gap: 14px; padding: 6px 14px; background: color-mix(in srgb, var(--落地-纸面) 86%, transparent); border: 1px solid var(--落地-线条); backdrop-filter: blur(8px); font-size: 14px; }
.corner-btn { padding: 0; border: 0; background: none; color: var(--落地-次要文字); font: inherit; cursor: pointer; }
.corner-btn:hover, .corner-link:hover { color: var(--落地-文字); }
.corner-link { color: var(--落地-文字); font-weight: 600; text-decoration: none; }
.corner-sep { width: 1px; height: 12px; background: var(--落地-线条); }

@media (max-width: 760px) {
  .corner-tools { top: 14px; right: 16px; padding: 5px 10px; gap: 10px; font-size: 13px; }
}
`
