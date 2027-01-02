/** 落地页各组件共用的基础样式。 */
export let 落地页基础样式 = `* { box-sizing: border-box; }
h1, h2, h3, h4, h5, p, ol, ul, blockquote { margin: 0; }
p { text-wrap: pretty; }
ol { padding: 0; list-style: none; }
a { color: inherit; }
h2 { font: 900 42px/1.2 var(--落地-正文字体); letter-spacing: -.02em; }
`

/** 落地页整体样式。 */
export let 落地页全体样式 = `:host { display: block; min-height: 100vh; background: var(--落地-纸面); color: var(--落地-文字); font: 400 17px/1.7 var(--落地-正文字体); }
`
