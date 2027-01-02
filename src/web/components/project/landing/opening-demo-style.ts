/** 首屏换语气的样式。下滑时保持稿面视觉统一，第 0 档单栏展示初稿，后续各档左栏批改上一步、右栏展示这一步改写。 */
export let 首屏换版样式 = `
.sheet { position: relative; width: 100%; height: 100vh; height: 100svh; min-height: 520px; overflow: hidden; container-type: size;
  background: var(--落地-纸面); color: var(--落地-文字); font: 400 16px/1.4 var(--落地-正文字体); }
.flow { position: absolute; inset: 0; padding: 28px var(--落地-页边) 44px; display: flex; flex-direction: column; transition: opacity .25s ease; }
.sheet .name { font-size: 17px; font-weight: 700; }
.sheet h1 { margin: clamp(14px, 4cqh, 44px) 0 0 -.05em; font-size: min(15cqw, 24cqh, calc(50cqh - 155px)); font-weight: 900; line-height: 1.04; letter-spacing: -.045em; }
.sheet h1 > span { display: table; white-space: nowrap; }
.sheet .lead-box { margin-top: auto; width: min(28em, 44cqw); }
.sheet .lead { font-size: 17px; line-height: 1.75; color: var(--落地-次要文字); }
.sheet .acts { margin-top: 24px; display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.sheet .flow a { transition: background-color .12s, color .12s; }
.enter { padding: 16px 28px; background: var(--落地-文字); color: var(--落地-纸面); font-size: 17px; font-weight: 700; line-height: 1.2; text-decoration: none; }
.enter:hover { background: var(--落地-红膜); color: var(--落地-红膜文字); }
.peel { font-size: 17px; font-weight: 700; text-decoration: underline 2px var(--落地-线条); text-underline-offset: 6px; }
.voice-seal { position: absolute; width: min(46cqw, 68cqh); aspect-ratio: 1; right: -4cqw; bottom: -6cqh; color: var(--落地-文字); pointer-events: none; transition: opacity .25s ease; }
.voice-seal .disc { fill: var(--落地-红膜); }
.voice-seal .dots { stroke: var(--落地-红膜文字); }

/* 批改与改写对比舞台 */
.text-stage { position: absolute; inset: 0; padding: 3.5cqh var(--落地-页边) 4cqh; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; opacity: 0; pointer-events: none; transition: opacity .35s ease; }
.text-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 1px solid var(--落地-线条); font-size: 15px; color: var(--落地-次要文字); }
.text-scene { font-weight: 700; color: var(--落地-文字); }

.diff-viewport { position: relative; flex: 1; min-height: 0; overflow: hidden; display: grid; }
.diff-grid { grid-area: 1 / 1; min-height: 0; height: 100%; display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; align-items: stretch; justify-items: center; will-change: transform; }
.diff-grid.is-split { grid-template-columns: repeat(2, minmax(0, 1fr)); justify-items: stretch; }
.diff-grid.is-ghost { pointer-events: none; z-index: 2; }
.diff-grid.is-ghost * { animation: none !important; }

.diff-pane { display: flex; flex-direction: column; min-height: 0; padding: 20px 24px; background: var(--落地-次纸面); border: 1px solid var(--落地-线条); overflow-y: auto; }
.diff-pane.is-right { background: var(--落地-纸面); border-color: var(--落地-铅笔); }
.diff-grid:not(.is-split) .diff-pane.is-left { width: calc((100% - 24px) / 2); background: var(--落地-纸面); }
.diff-grid:not(.is-split) .diff-pane.is-right { display: none; }

.pane-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 10px; margin-bottom: 14px; border-bottom: 1px dashed var(--落地-线条); font-size: 14px; font-weight: 700; color: var(--落地-次要文字); }
.diff-pane.is-right .pane-head { color: var(--落地-铅笔); }

.pane-body { display: flex; flex-direction: column; gap: 14px; font-size: clamp(14px, 1.45cqw, 17px); line-height: 1.9; color: var(--落地-文字); }

/* 语文老师批改样式：红笔圈出、波浪线、红笔划掉、旁注楷体批语 */
.mark-circle { border: 1.5px solid var(--落地-红膜); border-radius: 999px; padding: 1px 6px; margin: 0 2px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
.mark-wave { text-decoration: underline wavy var(--落地-红膜) 1.5px; text-underline-offset: 5px; }
.mark-del { text-decoration: line-through var(--落地-红膜) 1.8px; color: var(--落地-次要文字); }
.mark-note { display: inline-block; margin: 0 5px 0 3px; padding: 0 5px; font: 400 13px/1.35 var(--落地-批注字体); color: var(--落地-红膜); background: var(--落地-红底); border-radius: 3px; vertical-align: 1px; }

/* 左栏底部点评区：分写得好的、还要改的、评价 */
.pane-review { margin-top: 20px; padding-top: 18px; border-top: 1px dashed var(--落地-线条); display: flex; flex-direction: column; gap: 12px; flex: 1; justify-content: flex-end; }
.diff-grid:not(.is-split) .pane-review { display: none; }
.review-item { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; background: var(--落地-纸面); border-left: 4px solid var(--落地-铅笔); }
.review-item.is-bad { border-left-color: var(--落地-红膜); }
.review-item.is-summary { border-left-color: var(--落地-文字); }
.review-label { font-size: 13px; font-weight: 700; color: var(--落地-铅笔); letter-spacing: .04em; }
.review-item.is-bad .review-label { color: var(--落地-红膜); }
.review-item.is-summary .review-label { color: var(--落地-文字); }
.review-text { font-size: clamp(13px, 1.25cqw, 15px); line-height: 1.7; color: var(--落地-文字); }

.sheet.is-text-mode .flow,
.sheet.is-text-mode .voice-seal { opacity: 0; pointer-events: none; }
.sheet.is-text-mode .text-stage { opacity: 1; pointer-events: auto; }

@container (max-width: 760px) {
  .flow { padding: 20px 20px 24px; }
  .sheet h1 { margin-top: 18px; font-size: min(18.4cqw, 13cqh); }
  .sheet .lead-box { margin-top: 22px; width: auto; }
  .sheet .lead { font-size: 16px; }
  .sheet .acts { gap: 16px; margin-top: 18px; }
  .enter { padding: 14px 20px; font-size: 15px; }
  .peel { font-size: 15px; }
  .voice-seal { width: min(74cqw, calc(100cqh - 430px)); right: -5cqw; bottom: -4cqh; }
  .text-stage { padding: 16px; gap: 10px; }
  .diff-grid.is-split { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .diff-grid:not(.is-split) .diff-pane.is-left { width: 100%; }
  .diff-pane { padding: 12px 14px; }
  .pane-body { font-size: 14px; line-height: 1.7; gap: 8px; }
}

/* 纸边与迷你折线图 */
.margin { padding: 72px var(--落地-页边) 0; }
.margin li { display: grid; grid-template-columns: 9em minmax(0, 26em); gap: 0 24px; padding: 14px 0; border-top: 1px solid var(--落地-线条); }
.margin li > a { font-weight: 700; text-decoration: none; }
.margin li > p { font: 400 21px/1.6 var(--落地-批注字体); color: var(--落地-铅笔); }
.frame, .lead-line { display: none; }

.mini-chart-box { display: none; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--落地-线条); }
.mini-chart-head { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; color: var(--落地-次要文字); margin-bottom: 6px; }
.mini-chart-head strong { color: var(--落地-红膜); font-weight: 700; }
.mini-svg { width: 100%; height: auto; max-height: 92px; display: block; overflow: visible; }
.chart-node { cursor: pointer; }
.chart-node circle { transition: r .2s ease, fill .2s ease; }

.live .track { height: calc(100svh + 7 * 72svh); }
.live .pin { position: sticky; top: 0; height: 100svh; overflow: hidden; background: var(--落地-桌面); }
.live .sheet { min-height: 0; transform-origin: 0 0; transition: transform .6s cubic-bezier(.3, 0, .1, 1); }
.live .open .sheet { transform: translate(var(--tx), var(--ty)) scale(var(--s)); }
.live .frame { display: block; position: absolute; left: var(--tx); top: var(--ty); width: calc(var(--w) * var(--s)); height: calc(var(--h) * var(--s)); outline: 1px solid var(--落地-线条); pointer-events: none; opacity: 0; }
.live .open .frame { opacity: 1; transition: opacity .2s .45s; }
.frame svg { position: absolute; width: 19px; height: 19px; fill: none; stroke: var(--落地-线条); }
.frame svg:nth-child(1) { left: -25px; top: -25px; } .frame svg:nth-child(2) { right: -25px; top: -25px; }
.frame svg:nth-child(3) { left: -25px; bottom: -25px; } .frame svg:nth-child(4) { right: -25px; bottom: -25px; }
.live .lead-line { display: block; position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; opacity: 0; fill: var(--落地-铅笔); stroke: var(--落地-铅笔); }
.live .tall .lead-line { display: none; }
.live .open .lead-line.on { opacity: 1; transition: opacity .3s; }

.live .margin { position: absolute; padding: 0; left: var(--mx); top: var(--my); width: var(--mw); opacity: 0; visibility: hidden; }
.live .open .margin { opacity: 1; visibility: visible; transition: opacity .3s .35s; }
.live .mini-chart-box { display: block; }
.live .tall .mini-chart-box { display: none; }
.live .margin ol { position: relative; }
.live .margin li { display: block; padding: 0; border: 0; }
.live .margin li > a { display: flex; align-items: center; gap: 10px; padding: 3px 0; font-size: 14px; font-weight: 400; color: var(--落地-次要文字); }
.live .margin li > a::before { content: ""; width: 9px; height: 9px; border: 1px solid var(--落地-铅笔); }
.live .margin li.on > a::before { background: var(--落地-铅笔); }
.live .margin li.now > a { font-weight: 700; color: var(--落地-文字); }
.live .margin li > p { display: none; position: absolute; left: 0; right: 0; top: calc(100% + 20px); }
.live .margin li.now > p { display: block; animation: note .35s both; }
@keyframes note { from { opacity: 0; transform: translateX(-10px); } }
.live .tall .margin li > a { padding: 2px 0; font-size: 14px; }
.live .tall .margin ol { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; column-gap: 12px; }
.live .tall .margin li > p { top: calc(100% + 14px); font-size: 18px; line-height: 1.5; }

/* 静态对照：系统要求减少动效或窗口太矮时使用 */
.stills .margin li { grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); gap: 8px 32px; padding: 40px 0; }
.stills .margin li > a { grid-column: 2; align-self: end; font-size: 21px; }
.stills .margin li > p { grid-column: 2; align-self: start; }
.still { grid-column: 1; grid-row: 1 / 3; position: relative; overflow: hidden; outline: 1px solid var(--落地-线条); }
.still .sheet { position: absolute; left: 0; top: 0; min-height: 0; transform-origin: 0 0; }
@media (max-width: 760px) {
  .margin li, .stills .margin li { grid-template-columns: minmax(0, 1fr); }
  .stills .margin li > a, .stills .margin li > p, .still { grid-column: 1; grid-row: auto; }
}
`
