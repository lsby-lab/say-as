/** 首屏入场、言说气泡与批改动画。追加在首屏样式之后。 */
export let 首屏动效样式 = `
.sheet::before { content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(var(--落地-线条) 1px, transparent 1.5px) 0 0 / 22px 22px;
  mask-image: linear-gradient(215deg, #000, transparent 62%); }

.sheet h1 .char { display: inline-block; animation: char-in .7s cubic-bezier(.2, 1.5, .4, 1) calc(var(--i) * 70ms) both; }
@keyframes char-in { from { opacity: 0; translate: 0 .45em; rotate: 8deg; } }
.sheet h1 > span:last-child { color: var(--落地-红膜); transition: color .3s; }
.sheet h1 > span[data-tone="1"] { font-family: var(--落地-批注字体); color: var(--落地-铅笔); }
.sheet h1 > span[data-tone="2"] { color: var(--落地-文字); }
.sheet h1 > span[data-tone="3"] { font-family: "Songti SC", "Noto Serif CJK SC", SimSun, serif; color: var(--落地-红膜); }
.sheet h1 > span[data-tone="4"] { font-family: var(--落地-批注字体); color: var(--落地-红膜); }

.sheet .name, .sheet .lead-box, .sheet .acts { animation: rise .6s ease-out both; }
.sheet .lead-box { animation-delay: .6s; }
.sheet .acts { animation-delay: .75s; }
@keyframes rise { from { opacity: 0; translate: 0 18px; } }

.voice-seal { animation: seal-in 1s cubic-bezier(.2, 1.3, .35, 1) .15s both; transition: opacity .25s ease, translate .5s ease-out; }
@keyframes seal-in { from { opacity: 0; scale: .6; rotate: -35deg; } }
.voice-seal .ring { transform-origin: 500px 500px; animation: spin 60s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
.voice-seal .dots path { animation: dot-in .35s ease-out calc(.5s + var(--i) * 30ms) both; }
@keyframes dot-in { from { opacity: 0; stroke-width: 0; } }

.enter, .peel { display: inline-block; }
.sheet .flow a.enter { transition: background-color .12s, color .12s, translate .15s, box-shadow .15s; }
.sheet .flow a.enter:hover { translate: -3px -3px; box-shadow: 5px 5px 0 var(--落地-文字); }

.bubble { position: absolute; z-index: 2; left: calc(var(--落地-页边) + min(28em, 44cqw) + 40px); bottom: 48px; width: min(20em, 27cqw); min-height: 138px;
  padding: 16px 20px; background: var(--落地-纸面); border: 1.5px solid var(--落地-文字); border-radius: 18px 18px 4px 18px; box-shadow: 6px 6px 0 var(--落地-铅笔底);
  animation: rise .6s ease-out 1s both; }
.bubble-name { font-size: 13px; font-weight: 700; color: var(--落地-铅笔); }
.bubble-text { margin-top: 6px; font: 400 19px/1.65 var(--落地-批注字体); }
.bubble-text::after { content: ""; display: inline-block; width: 2px; height: 1em; margin-left: 2px; vertical-align: -2px; background: var(--落地-红膜); animation: blink 1s steps(2) infinite; }
@keyframes blink { 50% { opacity: 0; } }
@container (max-width: 960px) { .bubble { display: none; } }
@container (max-height: 620px) { .bubble { display: none; } }

/* 红笔依次批改 */
.mark-del { text-decoration: none; background: linear-gradient(var(--落地-红膜), var(--落地-红膜)) no-repeat 0 55% / 100% 2px; box-decoration-break: clone; -webkit-box-decoration-break: clone;
  animation: strike .45s ease-out calc(.25s + var(--i) * .22s) both; }
@keyframes strike { from { background-size: 0 2px; color: var(--落地-文字); } }
.mark-circle { border-radius: 48% 52% 46% 54% / 60% 55% 45% 40%; animation: circle-in .4s ease-out calc(.25s + var(--i) * .22s) both; }
@keyframes circle-in { from { border-color: transparent; box-shadow: 0 0 0 7px var(--落地-红底); } }
.mark-wave { animation: wave-in .45s ease-out calc(.25s + var(--i) * .22s) both; }
@keyframes wave-in { from { text-decoration-color: transparent; text-underline-offset: 11px; } }
.mark-note { rotate: -2deg; animation: note-pop .4s cubic-bezier(.2, 1.8, .4, 1) calc(.4s + var(--i) * .22s) both; }
@keyframes note-pop { from { opacity: 0; scale: .4; rotate: -12deg; } }

.diff-pane.is-right { box-shadow: 8px 8px 0 var(--落地-铅笔底); }
.diff-pane.is-right .pane-body p { animation: write-in .7s cubic-bezier(.3, 0, .2, 1) calc(.35s + var(--i) * .45s) both; }
@keyframes write-in { from { clip-path: inset(0 0 100% 0); translate: 0 10px; } to { clip-path: inset(0 0 -10% 0); } }
.stamp { display: inline-block; padding: 1px 9px; border: 2px solid var(--落地-红膜); border-radius: 4px; color: var(--落地-红膜); font: 700 14px/1.5 var(--落地-批注字体); rotate: -7deg;
  animation: stamp-in .4s cubic-bezier(.3, 1.6, .5, 1) 1.4s both; }
@keyframes stamp-in { from { opacity: 0; scale: 2.4; rotate: 8deg; } }

.live .margin li.now > a::before { animation: pulse 1.6s ease-out infinite; }
@keyframes pulse { from { box-shadow: 0 0 0 0 var(--落地-铅笔); } to { box-shadow: 0 0 0 8px transparent; } }

@media (prefers-reduced-motion: reduce) {
  .sheet *, .sheet *::before, .sheet *::after { animation: none !important; }
}
`
