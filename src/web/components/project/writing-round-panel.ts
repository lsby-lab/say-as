import type { 写作任务, 写作消息, 稿件版本 } from '../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { 创建元素 } from '../../global/tools/create-element'
import { 滚动容器 } from '../general/base/scroll-container'
import { 写作对话记录组件 } from './writing-conversation-log'

export function 取轮次名称(轮次: number): string {
  return 轮次 === 0 ? '初始稿' : `第 ${String(轮次)} 轮`
}

type 会话 = '操作' | '评审'

let 样式 = `
  :host { display: flex; flex-direction: column; background: var(--面板背景颜色); }
  header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; padding: 7px var(--间距-3); border-bottom: 1px solid var(--边框颜色); }
  .tabs { display: flex; flex-wrap: wrap; gap: 5px; }
  button { font: inherit; color: var(--文字颜色); background: transparent; border: 1px solid transparent; border-radius: var(--圆角-中); padding: 4px 9px; cursor: pointer; }
  button[aria-pressed='true'] { border-color: var(--主色调); background: var(--主色调-极淡); }
  .content { padding: var(--间距-3); font-size: 13px; line-height: 1.6; }
  .content p { margin: 6px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .meta { font-size: 12px; color: var(--次要文字颜色); }
  summary { cursor: pointer; }
  details { margin-top: 8px; }
  lsby-writing-conversation-log { height: 180px; margin-top: 6px; }
  [hidden] { display: none !important; }
`

export class 写作轮次面板组件 extends 组件基类<{}, {}> {
  static {
    this.注册组件('lsby-writing-round-panel', this)
  }

  private 任务: 写作任务 | null = null
  private 版本: 稿件版本 | undefined
  private 消息: readonly 写作消息[] = []
  private 当前会话: 会话 = '评审'
  private 已打开步骤: string | null = null
  private 操作按钮 = this.创建按钮('操作')
  private 评审按钮 = this.创建按钮('评审')
  private 工具栏 = 创建元素('div', { className: 'tabs', children: [this.操作按钮, this.评审按钮] })
  private 标题 = 创建元素('span', { className: 'meta' })
  private 内容 = 创建元素('div')
  private 日志 = new 写作对话记录组件()
  private 原始对话 = 创建元素('details', {
    children: [创建元素('summary', { textContent: '原始对话' }), this.日志],
    ontoggle: (): void => this.更新原始对话(),
  })
  private 滚动 = new 滚动容器()

  public 显示轮次(任务: 写作任务, 版本: 稿件版本 | undefined, 消息: readonly 写作消息[]): void {
    if (this.任务?.id !== 任务.id || this.版本?.round !== 版本?.round) {
      this.原始对话.open = false
      this.已打开步骤 = null
    }
    if (this.任务?.id !== 任务.id) this.当前会话 = '评审'
    this.任务 = 任务
    this.版本 = 版本
    this.消息 = 消息
    this.渲染()
  }

  public 打开步骤(步骤: string): void {
    this.已打开步骤 = 步骤
    this.当前会话 = 步骤 === '初始评估' || 步骤.endsWith('轮评审') ? '评审' : '操作'
    this.原始对话.open = this.获得会话消息().length > 0
    this.渲染()
    if (this.原始对话.open === true) this.原始对话.scrollIntoView({ block: 'nearest' })
  }

  protected override 当加载时(): void {
    this.滚动.style.flex = '1 1 0'
    this.滚动.append(创建元素('div', { className: 'content', children: [this.内容, this.原始对话] }))
    this.shadow.replaceChildren(
      创建元素('style', { textContent: 样式 }),
      创建元素('header', { children: [this.工具栏, this.标题] }),
      this.滚动,
    )
  }

  private 创建按钮(会话: 会话): HTMLButtonElement {
    return 创建元素('button', {
      type: 'button',
      textContent: `${会话}会话`,
      onclick: (): void => {
        this.当前会话 = 会话
        this.已打开步骤 = null
        this.原始对话.open = false
        this.滚动.获得滚动元素().scrollTop = 0
        this.渲染()
      },
    })
  }

  private 渲染(): void {
    let 任务 = this.任务
    if (任务 === null) return
    let 版本 = this.版本
    this.工具栏.hidden = 版本 === undefined
    this.操作按钮.setAttribute('aria-pressed', String(this.当前会话 === '操作'))
    this.评审按钮.setAttribute('aria-pressed', String(this.当前会话 === '评审'))
    this.标题.textContent = 版本 === undefined ? '运行记录' : 取轮次名称(版本.round)
    this.原始对话.hidden = this.获得会话消息().length === 0
    if (版本 === undefined) {
      this.内容.textContent = 任务.status === '运行中' ? '等待写作结果' : '暂无稿件版本'
    } else if (this.当前会话 === '操作') {
      let 操作 = 版本.operation
      this.内容.replaceChildren(
        创建元素('strong', { textContent: 操作?.mode ?? '准备初稿' }),
        ...(操作 === null
          ? []
          : [
              创建元素('p', { className: 'meta', textContent: 操作.theory }),
              ...(操作.instruction === '' ? [] : [创建元素('p', { textContent: 操作.instruction })]),
            ]),
        创建元素('p', { className: 'meta', textContent: '本轮稿件 → 评审会话' }),
      )
    } else {
      let 评审 = 版本.review
      let 目标 = 任务.draftHistory?.targetScore
      let 结论 = 评审 === null || 目标 === undefined ? '' : 评审.score >= 目标 ? '达标' : '未达标'
      let 后续演化 = 任务.flow?.节点列表.some((节点) => 节点.名称 === `第${String(版本.round + 1)}轮演化`) === true
      this.内容.replaceChildren(
        创建元素('strong', { textContent: 评审 === null ? '待评审' : `${String(评审.score)} 分 · ${结论}` }),
        ...(目标 === undefined ? [] : [创建元素('p', { className: 'meta', textContent: `通过线 ${String(目标)} 分` })]),
        ...(评审 === null ? [] : [创建元素('p', { textContent: 评审.feedback })]),
        ...(版本.decision === '回退'
          ? [创建元素('p', { className: 'meta', textContent: '本轮回退，保留上一个版本' })]
          : 结论 === '达标'
            ? [创建元素('p', { className: 'meta', textContent: '评审通过 → 本轮稿件定为成稿' })]
            : 评审 !== null && 后续演化
              ? [创建元素('p', { className: 'meta', textContent: '评审意见 → 下一轮操作会话' })]
              : []),
      )
    }
    this.更新原始对话()
  }

  private 获得会话消息(): 写作消息[] {
    if (this.已打开步骤 !== null) return this.消息.filter((消息) => 消息.节点 === this.已打开步骤)
    let 版本 = this.版本
    if (版本 === undefined) return [...this.消息]
    let 节点 =
      版本.round === 0
        ? this.当前会话 === '操作'
          ? '生成初始命题'
          : '初始评估'
        : `第${String(版本.round)}轮${this.当前会话 === '操作' ? '演化' : '评审'}`
    return this.消息.filter((消息) => 消息.节点 === 节点)
  }

  private 更新原始对话(): void {
    let 任务 = this.任务
    if (任务 === null || this.原始对话.open === false) return
    this.日志.显示任务(任务, this.获得会话消息())
  }
}
