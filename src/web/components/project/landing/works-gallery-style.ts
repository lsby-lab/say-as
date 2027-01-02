/** 作品演化对比展厅样式。版式沿用首屏：左栏是上一步与点评，右栏是这一步改写。 */
export let 作品对比样式 = `.works { padding: 96px var(--落地-页边) 40px; }
.works .intro { margin-top: 14px; color: var(--落地-次要文字); }
.works .disclaimer { margin-top: 8px; font-size: 14px; font-weight: 700; color: var(--落地-铅笔); }

/* 一个例子占一屏：标签行、题干、两栏。 */
.board { margin-top: 32px; padding-top: 8px; min-height: 100vh; min-height: 100svh; }
.toolbar { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 0 40px; border-bottom: 1px solid var(--落地-线条); }
.brief { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 32px; padding: 10px 0; }
.brief > div:first-child { flex: 1 1 520px; min-width: 0; }
.pick { min-width: 0; margin: 0; padding: 0; border: 0; display: flex; flex-wrap: wrap; gap: 0 28px; }
.pick legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pick label { position: relative; cursor: pointer; }
.pick input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
.pick label > span { display: block; padding: 10px 0; margin-bottom: -1px; border-bottom: 3px solid transparent; color: var(--落地-次要文字); transition: color .2s, border-color .2s; }
.pick label:hover > span { color: var(--落地-文字); }
.pick input:checked + span { color: var(--落地-文字); font-weight: 700; border-bottom-color: var(--落地-红膜); }
.pick input:focus-visible + span { outline: 2px solid var(--落地-铅笔); outline-offset: 3px; }

.ask blockquote { margin: 0; font: 700 17px/1.5 var(--落地-正文字体); animation: ask-in .45s ease-out; }
.ask-tags { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px 24px; }
.ask-tag-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; }
.ask-tag-title { flex: none; font-size: 13px; font-weight: 700; color: var(--落地-铅笔); }
.ask-tag-row.is-neg .ask-tag-title { color: var(--落地-红膜); }
.ask-tag-list { display: flex; flex-wrap: wrap; gap: 6px; }
.ask-tag { padding: 2px 8px; font: 400 12px/1.5 var(--落地-正文字体); background: var(--落地-铅笔底); color: var(--落地-铅笔); border: 1px solid color-mix(in srgb, var(--落地-铅笔) 25%, transparent); cursor: help; }
.ask-tag:focus-visible { outline: 2px solid var(--落地-铅笔); outline-offset: 2px; }
.ask-tag-row.is-neg .ask-tag { background: color-mix(in srgb, var(--落地-红膜) 10%, var(--落地-纸面)); color: var(--落地-红膜); border-color: color-mix(in srgb, var(--落地-红膜) 30%, transparent); }

.score-jump { margin-left: 8px; color: var(--落地-红膜); font: 700 13px/1.6 var(--落地-正文字体); font-variant-numeric: tabular-nums; }

.stepper { display: flex; align-items: center; gap: 12px; max-width: 100%; }
.chart-box { width: 240px; min-width: 0; }
.step-btn { flex: none; padding: 7px 14px; border: 1px solid var(--落地-铅笔); background: var(--落地-纸面); color: var(--落地-铅笔); font: 700 14px/1.4 var(--落地-正文字体); cursor: pointer; transition: background-color .2s, opacity .2s; }
.step-btn:hover:not(:disabled) { background: var(--落地-铅笔底); }
.step-btn:disabled { border-color: var(--落地-线条); color: var(--落地-次要文字); opacity: .45; cursor: default; }
.step-btn:focus-visible { outline: 2px solid var(--落地-铅笔); outline-offset: 2px; }
.mini-svg { display: block; width: 100%; height: auto; overflow: visible; }
.chart-node { cursor: pointer; }
.chart-node:focus, .chart-node:focus-visible { outline: none; }
.chart-node .node-ring { opacity: 0; transition: opacity .2s ease; }
.chart-node.is-active .node-ring, .chart-node:hover .node-ring, .chart-node:focus-visible .node-ring { opacity: 1; }
.chart-node text { font-family: var(--落地-正文字体); font-variant-numeric: tabular-nums; user-select: none; }

/* 限高：吸顶标签、折线图和两栏同屏可见，长文章在卡片里滚动。 */
.viewport { position: relative; margin: 0 -10px 0 0; padding: 0 10px 10px 0; overflow: hidden; }
.sides.is-ghost { position: absolute; top: 0; left: 0; right: 10px; z-index: 2; pointer-events: none; }
.sides { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: minmax(0, 1fr); gap: 24px; }
.doc-card { display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 12px 20px; border: 1px solid var(--落地-线条); }
.doc-card.is-left { background: var(--落地-次纸面); }
.doc-card.is-theory { background: var(--落地-纸面); border-color: var(--落地-铅笔); box-shadow: 8px 8px 0 var(--落地-铅笔底); }
/* 第 0 步只有初稿：和首屏一样单栏居中。右栏仍占位，高度不变。 */
.sides.is-single .is-left { translate: calc(50% + 12px) 0; background: var(--落地-纸面); }
.sides.is-single .is-theory { opacity: 0; pointer-events: none; }

.pane-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; min-height: 28px; padding-bottom: 8px; margin-bottom: 10px; border-bottom: 1px dashed var(--落地-线条); font-size: 14px; font-weight: 700; color: var(--落地-次要文字); }
.is-theory .pane-head { color: var(--落地-铅笔); }
.pane-title-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.raw-hold-btn { padding: 2px 10px; border: 1px solid var(--落地-线条); background: var(--落地-次纸面); color: var(--落地-次要文字); font: 700 13px/1.5 var(--落地-正文字体); cursor: pointer; user-select: none; touch-action: none; transition: border-color .15s, color .15s, background-color .15s; }
.raw-hold-btn:hover { border-color: var(--落地-铅笔); color: var(--落地-铅笔); }
.raw-hold-btn.is-holding { border-color: var(--落地-红膜); background: var(--落地-红膜); color: var(--落地-红膜文字); }
.raw-hold-btn:focus-visible { outline: 2px solid var(--落地-铅笔); outline-offset: 2px; }
.doc-card.is-theory.is-raw { background: var(--落地-次纸面); border-color: var(--落地-红膜); box-shadow: none; }
.doc-card.is-theory.is-raw .pane-head { color: var(--落地-红膜); }
.side-meta { display: inline-flex; align-items: center; gap: 10px; }
.mode-badge { padding: 1px 8px; background: var(--落地-铅笔底); font-size: 13px; }
.step-score { color: var(--落地-红膜); font-variant-numeric: tabular-nums; }


/* 各步内容叠在同一格里，卡片高度取最长的一步，切换时页面不会上下跳。 */
.layers { flex: 1; min-height: 0; display: grid; grid-template-rows: minmax(0, 1fr); }
.layer { grid-area: 1 / 1; min-height: 0; display: flex; flex-direction: column; visibility: hidden; }
.layer.on { visibility: visible; }
.doc-body { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin; padding-right: 8px; gap: .6em; font-size: var(--字号, 16px); line-height: 1.7; color: var(--落地-文字); }

.layer-foot { flex: none; overflow-y: auto; scrollbar-width: thin; padding-top: 8px; }
.layer-foot-inner { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px dashed var(--落地-线条); }
.is-left .layer-foot-inner { display: flex; flex-direction: column; gap: 8px; }
.theory-list { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; }
.term { padding: 0 0 2px; border: 0; background: none; color: var(--落地-文字); font: 700 calc(var(--字号, 16px) - 1px)/1.5 var(--落地-正文字体); cursor: help; text-decoration: underline dotted; text-decoration-color: var(--落地-铅笔); text-underline-offset: 4px; }
.term:hover, .term:focus-visible { color: var(--落地-红膜); text-decoration-color: currentColor; }
.term:focus-visible { outline: 2px solid var(--落地-铅笔); outline-offset: 3px; }
.detail-action { font-size: calc(var(--字号, 16px) - 2px); line-height: 1.6; color: var(--落地-次要文字); }

.review-item { display: flex; flex-direction: column; gap: 4px; padding: 8px 12px; background: var(--落地-纸面); border-left: 4px solid var(--落地-铅笔); }
.review-item.is-bad { border-left-color: var(--落地-红膜); }
.review-label { font-size: 13px; font-weight: 700; color: var(--落地-铅笔); letter-spacing: .04em; }
.review-item.is-bad .review-label { color: var(--落地-红膜); }
.review-list { margin: 0; padding-left: 16px; list-style: disc; display: flex; flex-direction: column; gap: 3px; }
.review-list li { font-size: calc(var(--字号, 16px) - 2px); line-height: 1.55; color: var(--落地-文字); }

@keyframes ask-in { from { opacity: 0; translate: -14px 0; } }
@media (prefers-reduced-motion: reduce) { .ask blockquote { animation: none; } }

@media (max-width: 960px) {
  .toolbar { gap: 4px 24px; border-bottom: 0; }
  .pick { width: 100%; border-bottom: 1px solid var(--落地-线条); }
}

@media (max-width: 760px) {
  h2 { font-size: min(34px, 8vw); }
  .works { padding-top: 72px; padding-bottom: 72px; }
  .board { min-height: 0; }
  .brief > div:first-child { flex-basis: 100%; }
  .pick { gap: 0 12px; font-size: 14px; }
  .ask blockquote { font-size: 17px; }
  .sides { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; gap: 16px; height: auto; min-height: 0; }
  .layer-foot { max-height: none; overflow-y: visible; }
  .stepper { width: 100%; gap: 6px; }
  .chart-box { flex: 1; }
  .step-btn { padding: 6px 8px; font-size: 13px; }
  .sides.is-single .is-left { translate: none; }
  .sides.is-single .is-theory { display: none; }
  .doc-card { padding: 16px; }
}
`
