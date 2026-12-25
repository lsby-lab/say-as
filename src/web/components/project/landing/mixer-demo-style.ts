export let 调音台样式 = `
  :host { display: grid; grid-template-columns: minmax(0, 8fr) minmax(0, 4fr); gap: 24px; }
  .script { padding: 18px 20px 20px; background: var(--凹槽颜色); box-shadow: inset 0 3px 12px rgba(0, 0, 0, 0.5); }
  .why { margin: 6px 0 16px; padding-bottom: 10px; border-bottom: 1px solid var(--边框颜色); font-size: 14px; line-height: 1.7; color: var(--次要文字颜色); }
  .line { position: relative; display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 12px; padding: 11px 10px 11px 14px; border-left: 2px solid var(--边框颜色); transition: background 0.25s, border-color 0.25s; }
  .line[data-changed='true'] { border-left-color: var(--主色调); background: rgba(152, 236, 98, 0.06); }
  .tag { position: absolute; top: -10px; left: 14px; padding: 0 8px; border-radius: 2px; background: var(--主色调); color: var(--按钮文字颜色); font-size: 12px; font-weight: 600; line-height: 20px; white-space: nowrap; }
  .who { padding-top: 4px; font-size: 14px; color: var(--次要文字颜色); }
  .say { font-family: var(--宋体); font-size: 18px; line-height: 1.85; }
  .act { color: #93a09a; }

  .controls { padding: 18px 20px 20px; }
  .request { margin-top: 6px; font-family: var(--宋体); font-size: 16px; line-height: 1.75; }
  .faders { display: flex; gap: 8px; margin-top: 20px; }
  .fader { flex: 1 1 0; display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; }
  .fader-name { font-size: 14px; font-weight: 600; }
  .rail { position: relative; width: 100%; height: 160px; }
  .track { position: absolute; left: 50%; top: 10px; bottom: 10px; width: 6px; border-radius: 3px; background: var(--凹槽颜色); box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.85), inset 0 -1px 0 rgba(255, 255, 255, 0.07); transform: translateX(-50%); }
  .fill { position: absolute; left: 0; bottom: 0; width: 100%; height: var(--位置); border-radius: 3px; background: var(--主色调); box-shadow: 0 0 10px rgba(152, 236, 98, 0.5); transition: height 0.12s linear, width 0.12s linear; }
  .fader-value { min-width: 64px; padding: 3px 6px; border: 1px solid var(--边框颜色); border-radius: 2px; background: var(--凹槽颜色); color: var(--提示颜色); font-size: 13px; text-align: center; }
  input { -webkit-appearance: none; appearance: none; position: absolute; left: 50%; top: 50%; width: 160px; height: 36px; margin: 0; background: transparent; cursor: grab; transform: translate(-50%, -50%) rotate(-90deg); }
  input:active { cursor: grabbing; }
  input::-webkit-slider-runnable-track { height: 36px; background: transparent; }
  input::-moz-range-track { height: 36px; background: transparent; }
  input::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 36px; border: 0; border-radius: 2px; background: linear-gradient(to right, #d6ded7 0 3px, #46534c 3px 15px, #c3cdc5 15px 18px); box-shadow: 0 0 0 1px #0a1410, 0 2px 6px rgba(0, 0, 0, 0.7); }
  input::-moz-range-thumb { width: 18px; height: 36px; border: 0; border-radius: 2px; background: linear-gradient(to right, #d6ded7 0 3px, #46534c 3px 15px, #c3cdc5 15px 18px); box-shadow: 0 0 0 1px #0a1410, 0 2px 6px rgba(0, 0, 0, 0.7); }
  .foot { display: flex; align-items: flex-start; gap: 14px; margin-top: 20px; }
  .foot p { flex: 1; font-size: 13px; line-height: 1.7; color: var(--次要文字颜色); }
  .foot button { flex: none; min-height: 34px; padding: 0 12px; border: 1px solid var(--边框颜色); border-radius: 2px; background: none; color: var(--文字颜色); font: inherit; font-size: 13px; cursor: pointer; }
  .foot button:hover:enabled { border-color: var(--主色调); color: var(--主色调); }
  .foot button:disabled { color: var(--次要文字颜色); cursor: default; opacity: 0.6; }

  @media (max-width: 1024px) {
    :host { grid-template-columns: minmax(0, 1fr); gap: 16px; }
    .controls { order: -1; }
  }
  @media (max-width: 720px) {
    .controls, .script { padding: 16px; }
    .faders { flex-direction: column; gap: 8px; margin-top: 12px; }
    .fader { flex: none; flex-direction: row; gap: 12px; }
    .fader-name { width: 60px; }
    .rail { flex: 1; width: auto; height: 38px; }
    .track { left: 0; right: 0; top: 50%; bottom: auto; width: auto; height: 6px; transform: translateY(-50%); }
    .fill { width: var(--位置); height: 100%; }
    input { width: 100%; transform: translate(-50%, -50%); }
    .foot { margin-top: 12px; }
    .line { grid-template-columns: 40px minmax(0, 1fr); padding: 12px 4px 12px 10px; }
    .tag { left: 10px; }
    .say { font-size: 16px; }
  }
`
