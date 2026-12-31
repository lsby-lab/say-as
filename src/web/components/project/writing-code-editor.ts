import { 组件基类 } from '../../base/base'
import { 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 演化数组Schema, type 演化数组项 } from './writing-debug-config'

type 发出事件类型 = { 数组变更: { items: 演化数组项[] } }
type 监听事件类型 = {}

let 编辑器样式 = `
  .editor-root { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--背景颜色); }
  .editor-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 10px;
    border-bottom: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    flex-shrink: 0;
  }
  .file-tab { font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar-actions { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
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
  .code-area { display: flex; flex: 1 1 0; min-height: 0; overflow: hidden; }
  .gutter {
    width: 44px;
    padding: 10px 6px 10px 0;
    text-align: right;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    line-height: 1.6;
    color: var(--次要文字颜色);
    background: var(--卡片背景颜色);
    border-right: 1px solid var(--边框颜色);
    overflow: hidden;
    user-select: none;
    white-space: pre;
    flex-shrink: 0;
  }
  .code-input {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    padding: 10px 12px;
    border: none;
    outline: none;
    resize: none;
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 13px;
    line-height: 1.6;
    tab-size: 2;
    box-sizing: border-box;
    user-select: text;
  }
  .status-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 3px 10px;
    font-size: 11px;
    color: var(--次要文字颜色);
    border-top: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    flex-shrink: 0;
  }
  .status-bar[data-error='true'] { color: var(--错误前景); }
`

export class 写作代码编辑器组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-code-editor', this)
  }

  private 当前数组: 演化数组项[] = []
  private 文件标题 = '未打开文件'

  private 标题文本 = 创建元素('span', { className: 'file-tab', textContent: '未打开文件' })
  private 格式化按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '格式化' })
  private 行号栏 = 创建元素('div', { className: 'gutter', textContent: '1' })
  private 代码框 = 创建元素('textarea', { className: 'code-input', spellcheck: false })
  private 状态文本 = 创建元素('span', { textContent: '就绪' })
  private 状态栏 = 创建元素('div', { className: 'status-bar' })

  public constructor() {
    super()
    this.style.display = 'block'
    this.style.height = '100%'
    this.style.minHeight = '0'

    this.代码框.onscroll = (): void => {
      this.行号栏.scrollTop = this.代码框.scrollTop
    }
    this.代码框.oninput = (): void => {
      this.更新行号()
      this.校验并同步()
    }
    this.代码框.onkeydown = (事件): void => {
      if (事件.key !== 'Tab') return
      事件.preventDefault()
      let 开始 = this.代码框.selectionStart
      let 结束 = this.代码框.selectionEnd
      let 原文 = this.代码框.value
      this.代码框.value = `${原文.slice(0, 开始)}  ${原文.slice(结束)}`
      this.代码框.selectionStart = 开始 + 2
      this.代码框.selectionEnd = 开始 + 2
      this.更新行号()
      this.校验并同步()
    }
    this.格式化按钮.onclick = (): void => this.格式化内容()
  }

  protected override 当加载时(): void {
    this.状态栏.replaceChildren(this.状态文本)
    this.shadow.replaceChildren(
      创建元素('style', { textContent: 编辑器样式 }),
      创建元素('div', {
        className: 'editor-root',
        children: [
          创建元素('div', {
            className: 'editor-bar',
            children: [this.标题文本, 创建元素('div', { className: 'bar-actions', children: [this.格式化按钮] })],
          }),
          创建元素('div', { className: 'code-area', children: [this.行号栏, this.代码框] }),
          this.状态栏,
        ],
      }),
    )
    this.刷新视图()
  }

  public 设置内容(标题: string, 数组: readonly 演化数组项[]): void {
    let 深拷贝 = (项: 演化数组项): 演化数组项 => (Array.isArray(项) ? 项.map(深拷贝) : 项)
    this.文件标题 = 标题
    this.当前数组 = 数组.map(深拷贝)
    this.刷新视图()
  }

  public 获取数组(): 演化数组项[] {
    return this.当前数组
  }

  public 校验当前代码合法(): boolean {
    try {
      let 解析 = 演化数组Schema.parse(JSON.parse(this.代码框.value))
      this.当前数组 = 解析
      return true
    } catch {
      return false
    }
  }

  private 刷新视图(): void {
    this.标题文本.textContent = this.文件标题
    this.代码框.value = this.当前数组.length === 0 ? '[]' : JSON.stringify(this.当前数组, null, 2)
    this.更新行号()
    this.设置状态(false, `合法 JSON 数组 · ${String(this.当前数组.length)} 块`)
  }

  private 更新行号(): void {
    let 行数 = this.代码框.value.split('\n').length
    let 序号们: string[] = []
    for (let i = 1; i <= 行数; i++) 序号们.push(String(i))
    this.行号栏.textContent = 序号们.join('\n')
  }

  private 校验并同步(): void {
    try {
      let 解析 = 演化数组Schema.parse(JSON.parse(this.代码框.value))
      this.当前数组 = 解析
      this.设置状态(false, `合法 JSON 数组 · ${String(解析.length)} 块`)
      this.派发事件('数组变更', { items: this.当前数组 })
    } catch (错误) {
      let 消息 = 错误 instanceof Error ? 错误.message : 'JSON 格式有误'
      this.设置状态(true, 消息)
    }
  }

  private 格式化内容(): void {
    try {
      let 解析 = 演化数组Schema.parse(JSON.parse(this.代码框.value))
      this.当前数组 = 解析
      this.代码框.value = JSON.stringify(解析, null, 2)
      this.更新行号()
      this.设置状态(false, `已格式化 · ${String(解析.length)} 块`)
      this.派发事件('数组变更', { items: this.当前数组 })
    } catch (错误) {
      错误提示(错误 instanceof Error ? 错误.message : 'JSON 格式有误，无法格式化')
    }
  }

  private 设置状态(有错: boolean, 文本: string): void {
    this.状态栏.dataset['error'] = String(有错)
    this.状态文本.textContent = 文本
  }
}
