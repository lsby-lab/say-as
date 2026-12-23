import type { 写作任务, 写作消息 } from '../../../model/writing/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { 成功提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 滚动容器 } from '../general/base/scroll-container'

type 发出事件类型 = { 请求删除: { 任务id: string } }
type 监听事件类型 = {}

let 贴底容差 = 48

let 记录样式 = `
  .entry { padding: 12px var(--间距-4); border-bottom: 1px solid var(--边框颜色); }
  .entry[data-role='提问'], .entry[data-role='系统'] { background: var(--背景颜色); }
  .entry-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; font-size: 12px; color: var(--次要文字颜色); }
  .entry-head strong { color: var(--文字颜色); }
  .entry pre { margin: 6px 0 0; font-family: ui-monospace, monospace; font-size: 12px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
  .hint { padding: 12px var(--间距-4); font-size: 13px; color: var(--次要文字颜色); }
  .result { padding: var(--间距-4); }
  .result article { margin: 10px 0 var(--间距-4); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 15px; line-height: 1.9; }
`

export function 格式化耗时(毫秒: number): string {
  let 秒 = Math.max(0, Math.round(毫秒 / 1000))
  return 秒 < 60 ? `${String(秒)} 秒` : `${String(Math.floor(秒 / 60))} 分 ${String(秒 % 60)} 秒`
}

function 取标题(消息: 写作消息): string {
  switch (消息.角色) {
    case '系统':
      return '系统提示'
    case '提问':
      return 消息.说明 === null ? '提问' : `提问 · ${消息.说明}`
    case '回答':
      return '智能体回答'
  }
}

function 创建条目头(标题: string, 附注: string): HTMLElement {
  return 创建元素('div', {
    className: 'entry-head',
    children: [创建元素('strong', { textContent: 标题 }), 创建元素('span', { textContent: 附注 })],
  })
}

/** 像日志一样按先后列出写作过程中的往来原文，末尾是成稿或停下的原因。 */
export class 写作对话记录组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-conversation-log', this)
  }

  private 任务: 写作任务 | null = null
  private 消息列表: 写作消息[] = []
  private 节点首条 = new Map<string, HTMLElement>()
  private 条目区 = 创建元素('div')
  private 结尾区 = 创建元素('div')
  private 等待文本 = 创建元素('div', { className: 'hint' })
  private 滚动 = new 滚动容器()

  protected override 当加载时(): void {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'block'
    宿主样式.minWidth = '0'
    宿主样式.minHeight = '0'
    this.滚动.replaceChildren(this.条目区, this.结尾区)
    this.shadow.replaceChildren(创建元素('style', { textContent: 记录样式 }), this.滚动)
    let 计时器 = window.setInterval((): void => this.更新等待文本(), 1000)
    this.注册清理((): void => window.clearInterval(计时器))
  }

  public 获得消息条数(): number {
    return this.消息列表.length
  }

  /** 换成另一个任务的记录：写完的停在成稿，还在写的停在最新一条。 */
  public 显示任务(任务: 写作任务, 消息列表: 写作消息[]): void {
    this.任务 = 任务
    this.消息列表 = []
    this.节点首条.clear()
    this.条目区.replaceChildren()
    this.添加条目(消息列表)
    this.渲染结尾()
    this.滚到末尾()
  }

  /** 用户停在底部时跟随最新内容，正在往上翻看时不打扰。 */
  public 追加(任务: 写作任务, 新消息: 写作消息[]): void {
    let 区域 = this.滚动.获得滚动元素()
    let 贴底 = 区域.scrollHeight - 区域.scrollTop - 区域.clientHeight <= 贴底容差
    let 状态变化 = this.任务?.status !== 任务.status
    this.任务 = 任务
    this.添加条目(新消息)
    if (状态变化 === true) this.渲染结尾()
    else this.更新等待文本()
    if (贴底 === true && (状态变化 === true || 新消息.length > 0)) this.滚到末尾()
  }

  /** 该步骤还没有对话时返回 false。 */
  public 跳到节点(名称: string): boolean {
    let 条目 = this.节点首条.get(名称)
    if (条目 === undefined) return false
    this.滚到(条目)
    return true
  }

  public 清空(): void {
    this.任务 = null
    this.消息列表 = []
    this.节点首条.clear()
    this.条目区.replaceChildren()
    this.结尾区.replaceChildren()
  }

  private 添加条目(新消息: 写作消息[]): void {
    for (let 消息 of 新消息) {
      let 上一条 = this.消息列表[this.消息列表.length - 1]
      let 时间 = new Date(消息.时间)
      let 用时 =
        消息.角色 === '回答' && 上一条 !== undefined
          ? `，用时 ${格式化耗时(时间.getTime() - new Date(上一条.时间).getTime())}`
          : ''
      let 条目 = 创建元素('section', {
        className: 'entry',
        children: [
          创建条目头(取标题(消息), `${时间.toLocaleTimeString()}${用时}`),
          创建元素('pre', { textContent: 消息.内容 }),
        ],
      })
      条目.dataset['role'] = 消息.角色
      if (消息.节点 !== null && this.节点首条.has(消息.节点) === false) this.节点首条.set(消息.节点, 条目)
      this.消息列表.push(消息)
      this.条目区.append(条目)
    }
  }

  private 渲染结尾(): void {
    let 任务 = this.任务
    if (任务 === null) return
    if (任务.status === '运行中') {
      this.结尾区.replaceChildren(this.等待文本)
      this.更新等待文本()
      return
    }
    let 正文 = 任务.text
    let 按钮们: HTMLElement[] = []
    if (正文 !== null) {
      按钮们.push(
        new 普通按钮({
          文本: '复制正文',
          点击处理函数: async (): Promise<void> => {
            await navigator.clipboard.writeText(正文)
            成功提示('已复制正文')
          },
        }),
      )
    }
    按钮们.push(
      new 普通按钮({ 文本: '删除任务', 点击处理函数: (): void => void this.派发事件('请求删除', { 任务id: 任务.id }) }),
    )
    let 耗时 = 任务.elapsedMs === null ? '' : `共 ${格式化耗时(任务.elapsedMs)}`
    this.结尾区.replaceChildren(
      ...(this.消息列表.length === 0
        ? [创建元素('div', { className: 'hint', textContent: '这个任务没有保存对话记录。' })]
        : []),
      创建元素('section', {
        className: 'result',
        children: [
          创建条目头(正文 === null ? 任务.status : '成稿', 耗时),
          ...(任务.error === null
            ? []
            : [
                创建元素('article', { textContent: 任务.error, style: { color: 'var(--错误前景)', fontSize: '13px' } }),
              ]),
          ...(正文 === null ? [] : [创建元素('article', { textContent: 正文 })]),
          创建元素('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-2)' }, children: 按钮们 }),
        ],
      }),
    )
  }

  private 更新等待文本(): void {
    if (this.任务?.status !== '运行中') return
    let 最后一条 = this.消息列表[this.消息列表.length - 1]
    if (最后一条 === undefined || 最后一条.角色 === '回答') {
      this.等待文本.textContent = '正在准备下一步'
      return
    }
    let 已等待 = 格式化耗时(Date.now() - new Date(最后一条.时间).getTime())
    this.等待文本.textContent = `等待智能体回答，已 ${已等待}`
  }

  private 滚到末尾(): void {
    this.滚到(this.结尾区)
  }

  /** 把元素顶端对齐到可视区顶端；内容不够高时停在底部。 */
  private 滚到(元素: HTMLElement): void {
    window.requestAnimationFrame((): void => {
      let 区域 = this.滚动.获得滚动元素()
      区域.scrollTop += 元素.getBoundingClientRect().top - 区域.getBoundingClientRect().top
    })
  }
}
