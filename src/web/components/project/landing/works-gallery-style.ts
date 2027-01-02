/** 千人千面文本对照展厅的样式。 */
export let 作品对比样式 = `.works { padding: 140px var(--落地-页边) 120px; }
.works .intro { margin-top: 20px; max-width: 44em; color: var(--落地-次要文字); }
.works ul, .works ol { margin: 0; padding: 0; list-style: none; }

.ask { margin-top: 32px; }
.ask blockquote { margin: 0; font: 700 21px/1.6 var(--落地-正文字体); }

.sticky-head { position: sticky; top: 0; z-index: 10; background: var(--落地-纸面); margin-top: 40px; padding-bottom: 20px; border-bottom: 1px solid var(--落地-线条); box-shadow: -3px 0 var(--落地-纸面), 3px 0 var(--落地-纸面); }
.sticky-head::after { content: ''; position: absolute; left: -3px; right: -3px; top: calc(100% + 1px); height: 18px; background: linear-gradient(to bottom, var(--落地-纸面), transparent); pointer-events: none; }

.pick, .bar { min-width: 0; margin: 0; padding: 0; border: 0; display: flex; flex-wrap: wrap; }
.pick { gap: 0 32px; border-bottom: 1px solid var(--落地-线条); }
.pick legend, .bar legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pick label, .bar label { position: relative; cursor: pointer; }
.pick input, .bar input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
.pick label span, .bar label span { display: block; border-bottom: 3px solid transparent; color: var(--落地-次要文字); }
.pick label span { padding: 10px 0; margin-bottom: -1px; }
.pick label:hover span, .bar label:hover span { color: var(--落地-文字); }
.pick input:checked + span, .bar input:checked + span { color: var(--落地-文字); font-weight: 700; border-bottom-color: var(--落地-红膜); }
.pick input:focus-visible + span, .bar input:focus-visible + span { outline: 2px solid var(--落地-铅笔); outline-offset: 3px; }

.pair { margin-top: 44px; }
.pair h3 { font: 700 21px/1.4 var(--落地-正文字体); }
.sides { margin-top: 10px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.bar { gap: 0 24px; align-items: baseline; }
.bar, .bar label span { font-size: 17px; line-height: 1.5; }
.bar label span { padding: 6px 2px 4px; }
p.bar, .bar > span { padding: 6px 0 7px; color: var(--落地-次要文字); }

.stage { position: relative; margin-top: 8px; display: grid; }
.doc-card { grid-area: 1 / 1; display: flex; flex-direction: column; justify-content: space-between; min-height: 240px; padding: 26px 28px; background: var(--落地-次纸面); border: 1px solid var(--落地-线条); }
.doc-card.is-theory { background: var(--落地-纸面); }
.doc-card.off { visibility: hidden; pointer-events: none; }
.doc-card.on { visibility: visible; z-index: 1; }
.doc-body { display: flex; flex-direction: column; gap: 12px; font-size: 16px; line-height: 1.8; color: var(--落地-文字); }
.doc-note { margin-top: 20px; padding-top: 12px; border-top: 1px dashed var(--落地-线条); font: 400 16px/1.5 var(--落地-批注字体); color: var(--落地-铅笔); }
.doc-card:not(.is-theory) .doc-note { color: var(--落地-次要文字); }

.mix { margin: 14px 0 0; display: grid; grid-template-columns: repeat(6, auto); justify-content: space-between; gap: 8px 12px; line-height: 1.5; }
.mix dt { font-size: 13px; color: var(--落地-次要文字); }
.mix dd { margin: 0; font-size: 15px; }
.mix .term { padding: 0 0 2px; border: 0; background: none; color: inherit; font: inherit; cursor: help; text-decoration: underline dotted; text-decoration-color: var(--落地-次要文字); text-underline-offset: 4px; }
.mix .term:hover, .mix .term:focus-visible { color: var(--落地-铅笔); text-decoration-color: currentColor; }
.mix .term:focus-visible { outline: 2px solid var(--落地-铅笔); outline-offset: 3px; }
.mix div:first-child dd { font-weight: 700; }

.show { margin-top: 8px; padding: 6px 0; border: 0; background: none; cursor: pointer; font: 400 15px/1.4 var(--落地-正文字体); color: var(--落地-铅笔); text-decoration: underline; text-underline-offset: 4px; text-decoration-color: var(--落地-线条); }
.show:hover { color: var(--落地-文字); }
.show:focus-visible { outline: 2px solid var(--落地-铅笔); outline-offset: 3px; }
.show[aria-expanded="true"] { font-weight: 700; color: var(--落地-文字); text-decoration-color: var(--落地-红膜); text-decoration-thickness: 3px; }

.ideas { margin-top: 28px; padding-top: 28px; border-top: 1px solid var(--落地-线条); display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 32px 56px; }
.ideas h4 { margin: 0; font: 700 19px/1.4 var(--落地-正文字体); }
.ideas .by { margin-top: 6px; font-size: 15px; color: var(--落地-次要文字); }
.ideas .question { margin-top: 10px; font: 400 17px/1.65 var(--落地-批注字体); color: var(--落地-铅笔); }
.ideas .draw { margin-top: 16px; font-size: 15px; line-height: 1.65; }
.draw li { position: relative; display: grid; grid-template-columns: 1.5em minmax(0, 1fr); padding: 8px 12px; }
.draw .number { color: var(--落地-次要文字); font-variant-numeric: tabular-nums; }
.draw .hit { margin: 8px 0; padding: 14px 12px; outline: 2px solid var(--落地-红膜); }
.draw b { position: absolute; top: -13px; right: 12px; padding: 0 8px; background: var(--落地-红膜); color: var(--落地-红膜文字); font-size: 13px; line-height: 24px; }

.doc-card { transition: translate .25s ease, box-shadow .25s ease, border-color .25s; }
.doc-card:hover { translate: 0 -4px; box-shadow: 0 14px 30px -18px color-mix(in srgb, var(--落地-文字) 45%, transparent); }
.doc-card.is-theory:hover { border-color: var(--落地-铅笔); box-shadow: 8px 8px 0 var(--落地-铅笔底); }
.pick label span, .bar label span { transition: color .2s, border-color .2s, translate .2s; }
.pick label:hover span, .bar label:hover span { translate: 0 -2px; }
.ask blockquote { padding-left: 18px; border-left: 4px solid var(--落地-红膜); animation: ask-in .45s ease-out; }
@keyframes ask-in { from { opacity: 0; translate: -14px 0; } }
.ideas { animation: ask-in .4s ease-out; }
.draw .hit { animation: hit-in .6s cubic-bezier(.2, 1.7, .4, 1) .25s both; }
@keyframes hit-in { from { outline-color: transparent; scale: 1.05; } }
@media (prefers-reduced-motion: reduce) { .ask blockquote, .ideas, .draw .hit { animation: none; } }

@media (max-width: 760px) {
  h2 { font-size: min(34px, 8vw); }
  .works { padding-top: 96px; padding-bottom: 72px; }
  .pick { gap: 0 12px; font-size: 14px; }
  .ask blockquote { font-size: 18px; }
  .mix { grid-template-columns: repeat(3, 1fr); justify-content: stretch; }
  .sides, .ideas { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .sides { gap: 16px; }
  .doc-card { min-height: 0; padding: 20px; }
}
`
