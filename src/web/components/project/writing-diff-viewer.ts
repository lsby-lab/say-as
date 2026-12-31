import { diffChars, diffLines } from 'diff'
import { 组件基类 } from '../../base/base'
import { 创建元素 } from '../../global/tools/create-element'
import { 滚动容器 } from '../general/base/scroll-container'
import { 拍平数组为预览, type 演化数组项 } from './writing-debug-config'

type 发出事件类型 = { 关闭对比: {} }
type 监听事件类型 = {}
type 对比模式 = '正文' | 'JSON'

export type 对比数据 = Readonly<{
  父标题: string
  父数组: readonly 演化数组项[]
  父正文: string | null
  子标题: string
  子数组: readonly 演化数组项[]
  子正文: string | null
}>

type 对齐行 = Readonly<{ 类型: '不变' | '修改' | '删除' | '新增'; 左文本: string | null; 右文本: string | null }>

let 对比样式 = `
  .diff-root { display: flex; flex-direction: column; height: 100%; min-height: 0; width: 100%; background: var(--背景颜色); }
  .diff-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 10px;
    border-bottom: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    flex-shrink: 0;
  }
  .bar-left, .bar-right { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .title-text { font-size: 12px; color: var(--次要文字颜色); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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
  .mini-btn[data-active='true'] { border-color: var(--主色调); background: var(--主色调-极淡); font-weight: 500; }
  .col-heads {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-bottom: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    flex-shrink: 0;
  }
  .col-head {
    padding: 4px 10px;
    font-size: 11px;
    color: var(--次要文字颜色);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .col-head:first-child { border-right: 1px solid var(--边框颜色); }
  .diff-scroll { flex: 1 1 0; min-height: 0; }
  .rows {
    display: flex;
    flex-direction: column;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    line-height: 1.65;
    user-select: text;
  }
  .rows[data-prose='true'] { font-family: inherit; font-size: 13px; line-height: 1.75; }
  .pair-row { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid rgba(128, 128, 128, 0.08); }
  .cell { display: flex; gap: 6px; padding: 3px 10px; min-width: 0; }
  .cell-text { flex: 1 1 0; min-width: 0; white-space: pre-wrap; word-break: break-word; }
  .cell:first-child { border-right: 1px solid var(--边框颜色); }
  .cell[data-kind='删除'] { background: rgba(239, 68, 68, 0.12); }
  .cell[data-kind='新增'] { background: rgba(34, 197, 94, 0.12); }
  .cell[data-kind='空'] { background: rgba(128, 128, 128, 0.04); }
  .sig { width: 12px; flex-shrink: 0; color: var(--次要文字颜色); user-select: none; }
  .tok-del { background: rgba(239, 68, 68, 0.34); border-radius: 2px; padding: 0 1px; }
  .tok-add { background: rgba(34, 197, 94, 0.34); border-radius: 2px; padding: 0 1px; }
`

function 规范为行列表(文本: string, 是正文: boolean): string[] {
  if (是正文 === false) return 文本.split('\n')
  return 文本
    .split('\n')
    .map((段) => 段.trim())
    .filter((段) => 段 !== '')
}

function 对齐块列表(左文本: string, 右文本: string): 对齐行[] {
  let 块列表 = diffLines(左文本, 右文本)
  let 结果: 对齐行[] = []
  let 拆行 = (值: string): string[] => {
    let 列表 = 值.split('\n')
    if (列表[列表.length - 1] === '') 列表.pop()
    return 列表
  }
  for (let i = 0; i < 块列表.length; i++) {
    let 当前 = 块列表[i]
    if (当前 === undefined) continue
    let 下一块 = 块列表[i + 1]
    if (当前.removed === true && 下一块?.added === true) {
      let 左行们 = 拆行(当前.value)
      let 右行们 = 拆行(下一块.value)
      let 上限 = Math.max(左行们.length, 右行们.length)
      for (let k = 0; k < 上限; k++) {
        let l = 左行们[k] ?? null
        let r = 右行们[k] ?? null
        结果.push({ 类型: l !== null && r !== null ? '修改' : l !== null ? '删除' : '新增', 左文本: l, 右文本: r })
      }
      i++
      continue
    }
    let 行们 = 拆行(当前.value)
    for (let 行 of 行们) {
      if (当前.removed === true) 结果.push({ 类型: '删除', 左文本: 行, 右文本: null })
      else if (当前.added === true) 结果.push({ 类型: '新增', 左文本: null, 右文本: 行 })
      else 结果.push({ 类型: '不变', 左文本: 行, 右文本: 行 })
    }
  }
  return 结果
}

function 渲染行内片段(
  左文本: string,
  右文本: string,
): { 左节点们: (HTMLElement | string)[]; 右节点们: (HTMLElement | string)[] } {
  let 片段们 = diffChars(左文本, 右文本)
  let 左节点们: (HTMLElement | string)[] = []
  let 右节点们: (HTMLElement | string)[] = []
  for (let 片 of 片段们) {
    if (片.removed === true) {
      左节点们.push(创建元素('span', { className: 'tok-del', textContent: 片.value }))
    } else if (片.added === true) {
      右节点们.push(创建元素('span', { className: 'tok-add', textContent: 片.value }))
    } else {
      左节点们.push(片.value)
      右节点们.push(片.value)
    }
  }
  return { 左节点们, 右节点们 }
}

export class 写作对比视图组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-diff-viewer', this)
  }

  private 模式: 对比模式 = '正文'
  private 数据: 对比数据 | null = null

  private 正文按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '正文对比' })
  private JSON按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: 'JSON 对比' })
  private 退出按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '退出对比' })
  private 标题 = 创建元素('span', { className: 'title-text', textContent: '父子版本对比' })
  private 左列头 = 创建元素('div', { className: 'col-head', textContent: '父版本' })
  private 右列头 = 创建元素('div', { className: 'col-head', textContent: '当前版本' })
  private 行列表容器 = 创建元素('div', { className: 'rows' })

  public constructor() {
    super()
    this.style.display = 'block'
    this.style.width = '100%'
    this.style.height = '100%'
    this.style.minHeight = '0'

    this.正文按钮.onclick = (): void => {
      this.模式 = '正文'
      this.渲染对比()
    }
    this.JSON按钮.onclick = (): void => {
      this.模式 = 'JSON'
      this.渲染对比()
    }
    this.退出按钮.onclick = (): void => {
      this.派发事件('关闭对比', {})
    }
  }

  protected override 当加载时(): void {
    let 滚动 = new 滚动容器()
    滚动.className = 'diff-scroll'
    滚动.replaceChildren(this.行列表容器)

    this.shadow.replaceChildren(
      创建元素('style', { textContent: 对比样式 }),
      创建元素('div', {
        className: 'diff-root',
        children: [
          创建元素('div', {
            className: 'diff-bar',
            children: [
              创建元素('div', { className: 'bar-left', children: [this.标题] }),
              创建元素('div', { className: 'bar-right', children: [this.正文按钮, this.JSON按钮, this.退出按钮] }),
            ],
          }),
          创建元素('div', { className: 'col-heads', children: [this.左列头, this.右列头] }),
          滚动,
        ],
      }),
    )
    this.渲染对比()
  }

  public 设置对比数据(数据: 对比数据): void {
    this.数据 = 数据
    this.渲染对比()
  }

  private 渲染对比(): void {
    this.正文按钮.dataset['active'] = String(this.模式 === '正文')
    this.JSON按钮.dataset['active'] = String(this.模式 === 'JSON')
    if (this.数据 === null) return

    this.标题.textContent = `${this.数据.父标题} → ${this.数据.子标题}`
    this.左列头.textContent = `父版本：${this.数据.父标题}`
    this.右列头.textContent = `当前：${this.数据.子标题}`

    let 是正文 = this.模式 === '正文'
    let 左原文 = 是正文
      ? (this.数据.父正文 ?? 拍平数组为预览(this.数据.父数组))
      : JSON.stringify(this.数据.父数组, null, 2)
    let 右原文 = 是正文
      ? (this.数据.子正文 ?? 拍平数组为预览(this.数据.子数组))
      : JSON.stringify(this.数据.子数组, null, 2)
    let 对齐行们 = 对齐块列表(规范为行列表(左原文, 是正文).join('\n'), 规范为行列表(右原文, 是正文).join('\n'))

    this.行列表容器.dataset['prose'] = String(是正文)
    this.行列表容器.replaceChildren(...对齐行们.map((项) => this.渲染对齐行(项)))
  }

  private 渲染对齐行(项: 对齐行): HTMLElement {
    let 左格 = 创建元素('div', { className: 'cell' })
    let 右格 = 创建元素('div', { className: 'cell' })
    if (项.类型 === '修改' && 项.左文本 !== null && 项.右文本 !== null) {
      let { 左节点们, 右节点们 } = 渲染行内片段(项.左文本, 项.右文本)
      左格.dataset['kind'] = '删除'
      右格.dataset['kind'] = '新增'
      左格.replaceChildren(
        创建元素('span', { className: 'sig', textContent: '-' }),
        创建元素('span', { className: 'cell-text', children: 左节点们 }),
      )
      右格.replaceChildren(
        创建元素('span', { className: 'sig', textContent: '+' }),
        创建元素('span', { className: 'cell-text', children: 右节点们 }),
      )
    } else {
      左格.dataset['kind'] = 项.左文本 === null ? '空' : 项.类型 === '删除' ? '删除' : '不变'
      右格.dataset['kind'] = 项.右文本 === null ? '空' : 项.类型 === '新增' ? '新增' : '不变'
      左格.replaceChildren(
        创建元素('span', { className: 'sig', textContent: 项.类型 === '删除' ? '-' : ' ' }),
        创建元素('span', { className: 'cell-text', textContent: 项.左文本 ?? '' }),
      )
      右格.replaceChildren(
        创建元素('span', { className: 'sig', textContent: 项.类型 === '新增' ? '+' : ' ' }),
        创建元素('span', { className: 'cell-text', textContent: 项.右文本 ?? '' }),
      )
    }
    return 创建元素('div', { className: 'pair-row', children: [左格, 右格] })
  }
}
