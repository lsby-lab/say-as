/** 落地页固定使用深色调音台配色，覆盖全局主题变量后，页头和流程图也会跟着换色。 */
export let 落地页配色 = `
  :host {
    color-scheme: dark;
    --背景颜色: #0e1613;
    --次要背景颜色: #080f0c;
    --卡片背景颜色: #19231f;
    --面板背景颜色: #19231f;
    --凹槽颜色: #050b08;
    --文字颜色: #efebe2;
    --正文颜色: #cbc6bb;
    --次要文字颜色: #a8aca4;
    --边框颜色: #3a4640;
    --主色调: #98ec62;
    --主色调-极淡: rgba(152, 236, 98, 0.1);
    --成功颜色: #6fae48;
    --提示颜色: #eca851;
    --按钮文字颜色: #081410;
    --聚焦环: 0 0 0 3px rgba(152, 236, 98, 0.3);
    --宋体: 'Songti SC', 'Source Han Serif SC', 'Noto Serif SC', 'Noto Serif CJK SC', SimSun, serif;
    --等宽: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
`

export let 落地页基础样式 = `
  *, *::before, *::after { box-sizing: border-box; }
  h1, h2, h3, p, ol, ul { margin: 0; padding: 0; }
  ol, ul { list-style: none; }
  .label { font-size: 13px; letter-spacing: 0.06em; color: var(--次要文字颜色); }
  .panel {
    background: var(--卡片背景颜色);
    border: 1px solid var(--边框颜色);
    border-radius: 2px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), inset 0 -1px 0 rgba(0, 0, 0, 0.35);
  }
`

export let 落地页样式 = `
  :host { display: block; min-height: 100vh; background: var(--背景颜色); color: var(--文字颜色); font-family: var(--字体家族); }
  main { overflow: clip; }
  section { padding: 96px 0; }
  .wrap { width: 100%; max-width: 1244px; margin: 0 auto; padding: 0 32px; }
  .split { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 24px 64px; }
  h1 { font-size: clamp(38px, 6vw, 80px); font-weight: 800; line-height: 1.12; letter-spacing: -0.02em; }
  h2 { font-size: clamp(26px, 3.2vw, 40px); font-weight: 800; line-height: 1.3; letter-spacing: -0.01em; text-wrap: balance; }
  h3 { font-size: 17px; font-weight: 700; line-height: 1.5; }
  .body { font-family: var(--宋体); font-size: 17px; line-height: 1.9; color: var(--正文颜色); }
  h2 + .body { margin-top: 18px; }

  nav { display: flex; align-items: center; gap: 20px; }
  nav button { padding: 6px 0; border: 0; background: none; color: var(--次要文字颜色); font: inherit; font-size: 15px; cursor: pointer; }
  nav button:hover, nav a:hover { color: var(--主色调); }
  nav a { color: var(--文字颜色); font-size: 15px; font-weight: 700; text-decoration: none; }
  .go {
    display: inline-flex; align-items: center; min-height: 52px; padding: 0 26px;
    border: 1px solid #b6f58a; border-radius: 2px; background: var(--主色调); color: var(--按钮文字颜色);
    font-size: 17px; font-weight: 700; text-decoration: none;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4), 0 2px 0 rgba(0, 0, 0, 0.55); transition: background 0.15s;
  }
  .go:hover { background: #a9f57a; }

  .hero { padding: 56px 0 72px; }
  .hero-text { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 24px 48px; align-items: end; margin-bottom: 40px; }
  .hero-text .go { margin-top: 22px; }

  .problem { border-top: 1px solid var(--边框颜色); }
  .rows li { padding: 18px 0; border-top: 1px solid var(--边框颜色); }
  .rows li:last-child { border-bottom: 1px solid var(--边框颜色); }
  .rows p { margin-top: 4px; font-size: 15px; line-height: 1.8; color: var(--次要文字颜色); }

  .example { background: var(--次要背景颜色); scroll-margin-top: 16px; }
  .steps { scroll-margin-top: 16px; }
  .step-groups { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 40px 28px; margin-top: 44px; }
  .step-groups > div > h3 { padding-bottom: 8px; border-bottom: 1px solid var(--边框颜色); font-size: 14px; color: var(--提示颜色); }
  .step-groups li { padding: 14px 0; border-bottom: 1px solid rgba(58, 70, 64, 0.6); }
  .step-groups strong { display: block; font-size: 16px; }
  .step-groups p { margin-top: 3px; font-size: 14px; line-height: 1.7; color: var(--正文颜色); }
  .step-groups small { display: block; margin-top: 4px; font-size: 12px; line-height: 1.6; color: var(--次要文字颜色); }

  .start { border-top: 1px solid var(--边框颜色); }
  .how { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 40px 0; border-top: 1px solid var(--边框颜色); }
  .how li { padding: 20px 20px 8px 0; }
  .how li + li { padding-left: 20px; border-left: 1px solid rgba(58, 70, 64, 0.65); }
  .how span { font-family: var(--等宽); font-size: 13px; color: var(--提示颜色); }
  .how p { margin-top: 4px; font-size: 14px; line-height: 1.7; color: var(--次要文字颜色); }

  .landing-footer { padding: 32px max(32px, calc((100% - 1180px) / 2)) !important; }
  .landing-footer a { color: inherit; text-decoration: none; }
  .landing-footer a:hover { color: var(--主色调); }
  .landing-records { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 16px; }
  .landing-police { display: inline-flex; align-items: center; gap: 5px; }
  .landing-police img { width: 14px; height: 14px; }

  @media (max-width: 1024px) {
    section { padding: 64px 0; }
    .hero { padding: 40px 0 56px; }
    .split, .hero-text { grid-template-columns: minmax(0, 1fr); }
    .step-groups { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 720px) {
    .wrap { padding: 0 20px; }
    nav { gap: 14px; }
    nav button { display: none; }
    .step-groups, .how { grid-template-columns: minmax(0, 1fr); }
    .how li, .how li + li { padding: 16px 0; border-left: 0; }
    .how li + li { border-top: 1px solid rgba(58, 70, 64, 0.65); }
    .landing-footer { flex-direction: column !important; padding: 28px 20px !important; text-align: center; }
    .landing-records { justify-content: center; }
  }
`
