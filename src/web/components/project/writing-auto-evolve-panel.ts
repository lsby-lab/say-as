import {
  全部评价标签,
  反向标签预设组,
  正向标签预设组,
  解析标签输入,
  type 单向标签预设,
  type 自动演化结果,
} from '../../../model/writing/index'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 信息提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 日志组件 } from '../general/log/log'
import type { 演化数组项 } from './writing-debug-config'

export type 自动演化触发详情 = Readonly<{
  positiveTags: string[]
  negativeTags: string[]
  targetScore: number
  maxSteps: number
}>

type 发出事件类型 = { 触发自动演化: 自动演化触发详情 }
type 监听事件类型 = {}

let 样式 = `
  .auto-root { display: flex; flex-direction: column; gap: 10px; flex: 1 1 auto; min-height: 0; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 11px; color: var(--次要文字颜色); }
  select, input, textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 6px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
  }
  textarea { resize: vertical; line-height: 1.45; }
  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .chip-row { display: flex; gap: 5px; flex-wrap: wrap; }
  .chip {
    padding: 2px 7px;
    border: 1px solid var(--边框颜色);
    border-radius: 999px;
    background: var(--背景颜色);
    color: var(--次要文字颜色);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
  }
  .chip:hover, .chip[data-active='true'] {
    color: var(--文字颜色);
    border-color: var(--主色调);
    background: var(--主色调-极淡);
  }
  .field-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .field-head select {
    width: auto;
    min-width: 110px;
    padding: 2px 6px;
    font-size: 11px;
  }
  .trace-field {
    flex: 1 1 0;
    min-height: 180px;
  }
  .trace-wrap {
    flex: 1 1 0;
    min-height: 160px;
  }
`

export class 写作自动演化面板组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-auto-evolve-panel', this)
  }

  private 运行中 = false
  private 正向预设选择 = 创建元素('select', {
    children: [
      ...正向标签预设组.map((组) => 创建元素('option', { value: 组.名称, textContent: 组.名称 })),
      创建元素('option', { value: '__custom__', textContent: '自定义' }),
    ],
  })
  private 反向预设选择 = 创建元素('select', {
    children: [
      ...反向标签预设组.map((组) => 创建元素('option', { value: 组.名称, textContent: 组.名称 })),
      创建元素('option', { value: '__custom__', textContent: '自定义' }),
    ],
  })
  private 正向输入 = 创建元素('textarea', { rows: 2, placeholder: '逗号或 / 分隔正向目标标签' })
  private 反向输入 = 创建元素('textarea', { rows: 2, placeholder: '逗号或 / 分隔反向避坑标签' })
  private 目标分输入 = 创建元素('input', { type: 'number', min: '1', max: '100', value: '85' })
  private 最大步数输入 = 创建元素('input', { type: 'number', min: '1', max: '12', value: '6' })
  private 正向按钮们 = new Map<string, HTMLButtonElement>()
  private 反向按钮们 = new Map<string, HTMLButtonElement>()
  private 开始按钮: 普通按钮
  private 日志框 = new 日志组件()

  public constructor() {
    super()
    this.style.display = 'flex'
    this.style.flexDirection = 'column'
    this.style.flex = '1 1 0'
    this.style.minHeight = '0'
    this.开始按钮 = new 普通按钮({ 文本: '开始自动推演', 点击处理函数: (): void => this.点击开始() })
    this.正向预设选择.onchange = (): void => this.应用单向预设(正向标签预设组, this.正向预设选择.value, this.正向输入)
    this.反向预设选择.onchange = (): void => this.应用单向预设(反向标签预设组, this.反向预设选择.value, this.反向输入)
    this.正向输入.oninput = (): void => {
      this.正向预设选择.value = '__custom__'
      this.刷新芯片高亮()
    }
    this.反向输入.oninput = (): void => {
      this.反向预设选择.value = '__custom__'
      this.刷新芯片高亮()
    }
  }

  protected override 当加载时(): void {
    let 正向芯片行 = 创建元素('div', {
      className: 'chip-row',
      children: 全部评价标签
        .filter((t) => t.方向 === '正向')
        .map((标签) => {
          let 按钮 = 创建元素('button', {
            type: 'button',
            className: 'chip',
            textContent: 标签.名称,
            title: 标签.说明,
            onclick: (): void => this.切换标签(this.正向输入, this.正向预设选择, 标签.名称),
          })
          this.正向按钮们.set(标签.名称, 按钮)
          return 按钮
        }),
    })

    let 反向芯片行 = 创建元素('div', {
      className: 'chip-row',
      children: 全部评价标签
        .filter((t) => t.方向 === '反向')
        .map((标签) => {
          let 按钮 = 创建元素('button', {
            type: 'button',
            className: 'chip',
            textContent: 标签.名称,
            title: 标签.说明,
            onclick: (): void => this.切换标签(this.反向输入, this.反向预设选择, 标签.名称),
          })
          this.反向按钮们.set(标签.名称, 按钮)
          return 按钮
        }),
    })

    this.shadow.replaceChildren(
      创建元素('style', { textContent: 样式 }),
      创建元素('div', {
        className: 'auto-root',
        children: [
          创建元素('div', {
            className: 'field',
            children: [
              创建元素('div', {
                className: 'field-head',
                children: [创建元素('label', { textContent: '正向标签（想要的特征）' }), this.正向预设选择],
              }),
              正向芯片行,
              this.正向输入,
            ],
          }),
          创建元素('div', {
            className: 'field',
            children: [
              创建元素('div', {
                className: 'field-head',
                children: [创建元素('label', { textContent: '反向标签（要避开的 AI 腔）' }), this.反向预设选择],
              }),
              反向芯片行,
              this.反向输入,
            ],
          }),
          创建元素('div', {
            className: 'row-2',
            children: [
              创建元素('div', {
                className: 'field',
                children: [创建元素('label', { textContent: '目标分数' }), this.目标分输入],
              }),
              创建元素('div', {
                className: 'field',
                children: [创建元素('label', { textContent: '最大步数' }), this.最大步数输入],
              }),
            ],
          }),
          this.开始按钮,
          创建元素('div', {
            className: 'field trace-field',
            children: [
              创建元素('label', { textContent: '推演轨迹' }),
              创建元素('div', { className: 'trace-wrap', children: [this.日志框] }),
            ],
          }),
        ],
      }),
    )

    let 默认正向 = 正向标签预设组[0]
    if (默认正向 !== undefined) this.应用单向预设(正向标签预设组, 默认正向.名称, this.正向输入)
    let 默认反向 = 反向标签预设组[0]
    if (默认反向 !== undefined) this.应用单向预设(反向标签预设组, 默认反向.名称, this.反向输入)
  }

  public 设置运行中(状态: boolean): void {
    this.运行中 = 状态
    this.开始按钮.设置禁用(状态)
    this.开始按钮.设置文本(状态 ? '自动推演中...' : '开始自动推演')
    if (状态 === true) {
      this.日志框.清空日志()
      this.日志框.添加日志('已启动自动推演，等待服务端实时日志...')
    }
  }

  public 追加日志(文本: string, 时间?: string): void {
    let 时分秒 = 时间 === undefined ? '' : `[${new Date(时间).toLocaleTimeString()}] `
    for (let 行 of 文本.split('\n')) {
      if (行.trim() !== '') this.日志框.添加日志(`${时分秒}${行}`)
    }
  }

  public 显示推演结果(结果: 自动演化结果): void {
    this.日志框.添加多条日志([
      `=== 自动推演完成：初始 ${String(结果.initialScore)} 分 -> 最佳 ${String(结果.bestScore)} 分（共 ${String(结果.steps.length)} 步，最佳节点 ${结果.bestSnapshotId ?? '当前'}） ===`,
    ])
  }

  private 应用单向预设(预设列表: readonly 单向标签预设[], 名称: string, 输入框: HTMLTextAreaElement): void {
    let 组 = 预设列表.find((项) => 项.名称 === 名称)
    if (组 === undefined) return
    输入框.value = 组.标签列表.join(' / ')
    this.刷新芯片高亮()
  }

  private 切换标签(输入框: HTMLTextAreaElement, 预设选择: HTMLSelectElement, 名称: string): void {
    let 列表 = 解析标签输入(输入框.value)
    let 下一步 = 列表.includes(名称) ? 列表.filter((s) => s !== 名称) : [...列表, 名称]
    输入框.value = 下一步.join(' / ')
    预设选择.value = '__custom__'
    this.刷新芯片高亮()
  }

  private 刷新芯片高亮(): void {
    let 正向集 = new Set(解析标签输入(this.正向输入.value))
    let 反向集 = new Set(解析标签输入(this.反向输入.value))
    for (let [名称, 按钮] of this.正向按钮们.entries()) 按钮.dataset['active'] = String(正向集.has(名称))
    for (let [名称, 按钮] of this.反向按钮们.entries()) 按钮.dataset['active'] = String(反向集.has(名称))
  }

  private 点击开始(): void {
    if (this.运行中 === true) return
    let positiveTags = 解析标签输入(this.正向输入.value)
    if (positiveTags.length === 0) return
    let negativeTags = 解析标签输入(this.反向输入.value)
    let 目标分原始 = Number(this.目标分输入.value)
    let 最大步原始 = Number(this.最大步数输入.value)
    let targetScore = Number.isFinite(目标分原始) && 目标分原始 >= 1 ? Math.min(100, Math.round(目标分原始)) : 85
    let maxSteps = Number.isFinite(最大步原始) && 最大步原始 >= 1 ? Math.min(12, Math.round(最大步原始)) : 6
    this.派发事件('触发自动演化', { positiveTags, negativeTags, targetScore, maxSteps })
  }
}

export async function 请求执行自动演化(选项: {
  taskId: string | null
  parentSnapshotId: string | null
  aiId: string
  modelParams: { temperature?: number; topP?: number; maxTokens?: number; reasoningEffort?: 'low' | 'medium' | 'high' }
  request: string
  items: 演化数组项[]
  positiveTags: string[]
  negativeTags: string[]
  targetScore: number
  maxSteps: number
}): Promise<自动演化结果 | null> {
  let 结果 = await API管理器.请求postJson('/api/project/writing-debug/auto-evolve', {
    taskId: 选项.taskId,
    parentSnapshotId: 选项.parentSnapshotId,
    aiId: 选项.aiId,
    modelParams: 选项.modelParams,
    request: 选项.request,
    items: 选项.items,
    positiveTags: 选项.positiveTags,
    negativeTags: 选项.negativeTags,
    targetScore: 选项.targetScore,
    maxSteps: 选项.maxSteps,
  })
  if (结果.status !== 'success') {
    错误提示(结果.data)
    return null
  }
  信息提示(`自动推演完成：最佳 ${String(结果.data.bestScore)} 分（初始 ${String(结果.data.initialScore)} 分）`)
  return 结果.data
}
