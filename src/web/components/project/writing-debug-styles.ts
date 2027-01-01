export let 调试页面样式 = `
  .root { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--背景颜色); color: var(--文字颜色); user-select: none; }
  .topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--间距-3);
    padding: 6px var(--间距-3);
    border-bottom: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    flex-shrink: 0;
  }
  .topbar-left { display: flex; align-items: center; gap: var(--间距-3); flex-wrap: wrap; font-size: 13px; }
  .model-badge { font-size: 12px; color: var(--次要文字颜色); }
  .model-badge[data-error='true'] { color: var(--错误前景); }
  .nav-links { display: flex; gap: var(--间距-3); font-size: 12px; }
  .nav-links a { color: var(--次要文字颜色); text-decoration: none; }

  .workbench { display: flex; flex: 1 1 0; min-width: 0; min-height: 0; overflow: hidden; }
  .activity-bar {
    width: 44px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
    border-right: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
  }
  .activity-group { display: flex; flex-direction: column; gap: 6px; align-items: center; width: 100%; }
  .act-btn {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid transparent;
    border-radius: var(--圆角-小);
    background: transparent;
    color: var(--次要文字颜色);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
  }
  .act-btn:hover { color: var(--文字颜色); background: var(--背景颜色); }
  .act-btn[data-active='true'] { color: var(--文字颜色); border-color: var(--主色调); background: var(--主色调-极淡); }

  .explorer-pane {
    width: 250px;
    min-width: 160px;
    max-width: 480px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--卡片背景颜色);
  }
  .explorer-pane[data-hidden='true'] { display: none; }
  .pane-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 10px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--次要文字颜色);
    border-bottom: 1px solid var(--边框颜色);
    flex-shrink: 0;
  }
  .new-task-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px;
    border-bottom: 1px solid var(--边框颜色);
    background: var(--背景颜色);
    flex-shrink: 0;
  }
  .new-task-box[data-hidden='true'] { display: none; }
  .tree-scroll { flex: 1 1 0; min-height: 0; }
  .tree-list { display: flex; flex-direction: column; padding: 6px 4px; gap: 2px; }
  .tree-folder { display: flex; flex-direction: column; }
  .tree-row {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px;
    border: none;
    border-radius: var(--圆角-小);
    background: transparent;
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    min-width: 0;
  }
  .tree-row:hover { background: var(--背景颜色); }
  .tree-row[data-selected='true'] { background: var(--主色调-极淡); color: var(--文字颜色); font-weight: 500; }
  .tree-row[data-multi-selected='true'] { background: var(--主色调-极淡); outline: 1px solid var(--主色调); }
  .context-menu {
    position: fixed;
    z-index: 80;
    min-width: 150px;
    padding: 4px;
    border-radius: var(--圆角-小);
    border: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .context-menu[data-hidden='true'] { display: none; }
  .ctx-item {
    padding: 5px 10px;
    border: none;
    border-radius: var(--圆角-小);
    background: transparent;
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
    text-align: left;
    cursor: pointer;
  }
  .ctx-item:hover { background: var(--背景颜色); }
  .ctx-item[data-danger='true'] { color: var(--错误前景); }
  .tree-label { flex: 1 1 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tree-score {
    font-size: 10px;
    padding: 0 4px;
    border-radius: 4px;
    flex-shrink: 0;
    color: var(--成功前景);
    background: var(--背景颜色);
  }
  .tree-score[data-action='回退'] { color: var(--警告前景); }
  .tree-score[data-action='初始评估'] { color: var(--次要文字颜色); }
  .tree-meta { font-size: 10px; color: var(--次要文字颜色); flex-shrink: 0; }
  .tree-children { display: flex; flex-direction: column; padding-left: 14px; gap: 1px; }

  .center-split { flex: 1 1 0; min-width: 240px; min-height: 0; display: flex; flex-direction: column; }
  .editor-pane { flex: 1 1 0; min-height: 140px; display: flex; flex-direction: row; min-width: 0; }
  .editor-pane[data-mode='task'] .editor-col,
  .editor-pane[data-mode='task'] .resizer-v { display: none; }
  .editor-pane[data-mode='task'] .preview-col { width: 100% !important; flex: 1 1 0; }
  .editor-col { flex: 1 1 0; min-width: 200px; min-height: 0; display: flex; flex-direction: column; }
  .preview-col { width: 42%; min-width: 180px; flex-shrink: 0; min-height: 0; display: flex; flex-direction: column; background: var(--背景颜色); }
  .preview-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 10px; font-size: 12px; font-weight: 500; border-bottom: 1px solid var(--边框颜色); background: var(--卡片背景颜色); flex-shrink: 0; }
  .preview-scroll { flex: 1 1 0; min-height: 0; }
  .preview-body { padding: 12px 14px; font-size: 13px; line-height: 1.75; white-space: pre-wrap; user-select: text; }
  .bottom-pane { height: 200px; min-height: 90px; flex-shrink: 0; display: flex; flex-direction: column; min-width: 0; }

  .right-sidebar {
    width: 300px;
    min-width: 220px;
    max-width: 520px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--卡片背景颜色);
  }

  .resizer-v { width: 4px; flex-shrink: 0; cursor: col-resize; background: var(--边框颜色); transition: background 0.15s; }
  .resizer-v:hover, .resizer-v[data-dragging='true'] { background: var(--主色调); }
  .resizer-h { height: 4px; flex-shrink: 0; cursor: row-resize; background: var(--边框颜色); transition: background 0.15s; }
  .resizer-h:hover, .resizer-h[data-dragging='true'] { background: var(--主色调); }

  .pane-tabs { display: flex; gap: 6px; padding: 6px 10px; border-bottom: 1px solid var(--边框颜色); background: var(--卡片背景颜色); flex-shrink: 0; }
  .pane-tab {
    padding: 4px 10px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .pane-tab[data-active='true'] { border-color: var(--主色调); background: var(--主色调-极淡); font-weight: 500; }
  .pane-body { padding: 10px 12px; font-size: 13px; line-height: 1.7; white-space: pre-wrap; user-select: text; }
  .diff-box { display: flex; flex-direction: column; gap: 10px; }
  .diff-block { padding: 8px 10px; border-radius: var(--圆角-小); border: 1px solid var(--边框颜色); background: var(--卡片背景颜色); font-size: 12px; line-height: 1.6; white-space: pre-wrap; }
  .diff-label { font-size: 11px; color: var(--次要文字颜色); margin-bottom: 4px; }
  .flow-track { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 4px 0; }
  .flow-node {
    padding: 6px 10px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--卡片背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .flow-node:hover { border-color: var(--主色调); }
  .flow-node[data-active='true'] { border-color: var(--主色调); background: var(--主色调-极淡); font-weight: 500; }
  .flow-node-sub { font-size: 10px; color: var(--次要文字颜色); }
  .flow-arrow { font-size: 13px; color: var(--次要文字颜色); user-select: none; }

  textarea, select, input {
    width: 100%;
    box-sizing: border-box;
    padding: 6px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--卡片背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
  }
  .mini-btn {
    padding: 2px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
  }
  .mini-btn:hover { border-color: var(--主色调); }

  .settings-mask {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 50;
  }
  .settings-mask[data-hidden='true'] { display: none; }
  .settings-modal {
    width: 360px;
    max-width: calc(100vw - 32px);
    padding: 16px;
    border-radius: var(--圆角-中);
    border: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .settings-head { display: flex; justify-content: space-between; align-items: center; font-size: 14px; font-weight: 500; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--次要文字颜色); }
  .params-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
`
