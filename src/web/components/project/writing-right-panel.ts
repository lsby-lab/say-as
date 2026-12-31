import { 全部理论, type 自动演化结果 } from '../../../model/writing/index'
import { 预览迭代提示词 } from '../../../model/writing/runtime/iterate-prompts'
import { 组件基类 } from '../../base/base'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 滚动容器 } from '../general/base/scroll-container'
import { 写作自动演化面板组件, type 自动演化触发详情 } from './writing-auto-evolve-panel'

export type { 自动演化触发详情 }

export type 迭代操作模式 = '瘦身分段' | '风格转译' | '抽签变体' | '拍平正文'

export type 演化触发详情 = Readonly<{
  mode: 迭代操作模式
  targetIndex: number | null
  theoryHint: string
  instruction: string
}>

type 发出事件类型 = { 触发演化: 演化触发详情; 触发自动演化: 自动演化触发详情 }
type 监听事件类型 = {}

let 面板样式 = `
  .panel-root { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 10px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--次要文字颜色);
    border-bottom: 1px solid var(--边框颜色);
    flex-shrink: 0;
  }
  .mode-tabs { display: flex; gap: 4px; }
  .mode-tab {
    padding: 2px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: transparent;
    color: var(--次要文字颜色);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
  }
  .mode-tab[data-active='true'] {
    color: var(--文字颜色);
    border-color: var(--主色调);
    background: var(--主色调-极淡);
  }
  [data-hidden='true'] { display: none !important; }
  .panel-scroll { flex: 1 1 0; min-height: 0; }
  .panel-inner { display: flex; flex-direction: column; gap: 10px; padding: 10px; box-sizing: border-box; }
  .auto-inner { height: 100%; }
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
  textarea { resize: vertical; line-height: 1.5; }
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
  .chip:hover, .chip[data-active='true'] { color: var(--文字颜色); border-color: var(--主色调); background: var(--主色调-极淡); }
  .theory-detail {
    padding: 7px 8px;
    border-radius: var(--圆角-小);
    background: var(--背景颜色);
    border: 1px solid var(--边框颜色);
    font-size: 11px;
    line-height: 1.5;
    color: var(--次要文字颜色);
    white-space: pre-wrap;
    user-select: text;
  }
`

export class 写作右侧演化面板组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-right-panel', this)
  }

  private 正在演化 = false
  private 块总数 = 0
  private 当前页签: '手动' | '自动' = '手动'
  private 手动Tab按钮 = 创建元素('button', { type: 'button', className: 'mode-tab', textContent: '手动演化' })
  private 自动Tab按钮 = 创建元素('button', { type: 'button', className: 'mode-tab', textContent: '自动推演' })
  private 手动容器 = 创建元素('div', { className: 'panel-inner' })
  private 自动面板 = new 写作自动演化面板组件()
  private 自动容器 = 创建元素('div', { className: 'panel-inner auto-inner' })

  private 模式选择 = 创建元素('select', {
    children: (['瘦身分段', '风格转译', '抽签变体', '拍平正文'] as const).map((项) =>
      创建元素('option', { value: 项, textContent: 项 }),
    ),
  })
  private 范围选择 = 创建元素('select')
  private 理论输入 = 创建元素('input', { type: 'text', placeholder: '点选或输入理论名' })
  private 指令输入 = 创建元素('textarea', { rows: 3, placeholder: '独立指导说明（如：更冷酷、删掉枝节）' })
  private 完整提示框 = 创建元素('div', { className: 'theory-detail' })
  private 标签按钮们 = new Map<string, HTMLButtonElement>()
  private 演化按钮: 普通按钮

  public constructor() {
    super()
    this.style.display = 'block'
    this.style.height = '100%'
    this.style.minHeight = '0'

    this.演化按钮 = new 普通按钮({ 文本: '演化', 点击处理函数: (): void => this.点击演化() })
    this.模式选择.onchange = (): void => this.更新提示词预览()
    this.理论输入.oninput = (): void => this.更新理论高亮与详情()
    this.指令输入.oninput = (): void => this.更新提示词预览()
    this.手动Tab按钮.onclick = (): void => this.切换页签('手动')
    this.自动Tab按钮.onclick = (): void => this.切换页签('自动')
    this.自动面板.监听发出事件('触发自动演化', (e) => {
      this.派发事件('触发自动演化', e.detail)
    })
  }

  protected override 当加载时(): void {
    let 快捷标签行 = 创建元素('div', {
      className: 'chip-row',
      children: 全部理论.map((理论) => {
        let 按钮 = 创建元素('button', {
          type: 'button',
          className: 'chip',
          textContent: 理论.名称,
          title: `${理论.出处}\n${理论.解释}`,
          onclick: (): void => this.切换理论标签(理论.名称),
        })
        this.标签按钮们.set(理论.名称, 按钮)
        return 按钮
      }),
    })

    this.手动容器.replaceChildren(
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '演化动作' }), this.模式选择],
      }),
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '作用范围' }), this.范围选择],
      }),
      创建元素('div', { className: 'field', children: [创建元素('label', { textContent: '理论库' }), 快捷标签行] }),
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '已选理论' }), this.理论输入],
      }),
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '独立指导说明' }), this.指令输入],
      }),
      this.演化按钮,
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '完整提示词' }), this.完整提示框],
      }),
    )
    this.自动容器.replaceChildren(this.自动面板)

    let 滚动 = new 滚动容器()
    滚动.className = 'panel-scroll'
    滚动.replaceChildren(this.手动容器, this.自动容器)

    this.shadow.replaceChildren(
      创建元素('style', { textContent: 面板样式 }),
      创建元素('div', {
        className: 'panel-root',
        children: [
          创建元素('div', {
            className: 'panel-head',
            children: [
              创建元素('span', { textContent: '演化控制台' }),
              创建元素('div', { className: 'mode-tabs', children: [this.手动Tab按钮, this.自动Tab按钮] }),
            ],
          }),
          滚动,
        ],
      }),
    )
    this.切换页签('手动')
    this.设置块数(this.块总数)
    this.更新提示词预览()
  }

  public 设置块数(数量: number): void {
    this.块总数 = 数量
    let 原先值 = this.范围选择.value
    let 选项们 = [
      创建元素('option', { value: '', textContent: '全篇数组' }),
      ...Array.from({ length: 数量 }, (_, i) =>
        创建元素('option', { value: String(i), textContent: `仅第 ${String(i + 1)} 块` }),
      ),
    ]
    this.范围选择.replaceChildren(...选项们)
    if (原先值 !== '' && Number(原先值) < 数量) {
      this.范围选择.value = 原先值
    }
  }

  public 设置演化中(状态: boolean): void {
    this.正在演化 = 状态
    this.演化按钮.设置禁用(状态)
    this.演化按钮.设置文本(状态 ? '演化中...' : '演化')
  }

  public 设置自动演化中(状态: boolean): void {
    this.自动面板.设置运行中(状态)
  }

  public 显示自动推演结果(结果: 自动演化结果): void {
    this.自动面板.显示推演结果(结果)
  }

  public 追加自动推演日志(文本: string, 时间?: string): void {
    this.自动面板.追加日志(文本, 时间)
  }

  private 切换页签(页签: '手动' | '自动'): void {
    this.当前页签 = 页签
    this.手动Tab按钮.dataset['active'] = String(this.当前页签 === '手动')
    this.自动Tab按钮.dataset['active'] = String(this.当前页签 === '自动')
    this.手动容器.dataset['hidden'] = String(this.当前页签 !== '手动')
    this.自动容器.dataset['hidden'] = String(this.当前页签 !== '自动')
  }

  private 切换理论标签(名称: string): void {
    let 当前列表 = this.理论输入.value
      .split('/')
      .map((s) => s.trim())
      .filter((s) => s !== '')
    let 存在 = 当前列表.includes(名称)
    let 下一步 = 存在 ? 当前列表.filter((s) => s !== 名称) : [...当前列表, 名称]
    this.理论输入.value = 下一步.join(' / ')
    this.更新理论高亮与详情()
  }

  private 更新理论高亮与详情(): void {
    let 原文 = this.理论输入.value.trim()
    for (let [名称, 按钮] of this.标签按钮们.entries()) {
      按钮.dataset['active'] = String(原文.includes(名称))
    }
    this.更新提示词预览()
  }

  private 更新提示词预览(): void {
    let 模式 = this.模式选择.value
    if (模式 !== '瘦身分段' && 模式 !== '风格转译' && 模式 !== '抽签变体' && 模式 !== '拍平正文') return
    this.完整提示框.textContent = 预览迭代提示词({ 模式, 理论: this.理论输入.value, 指令: this.指令输入.value })
  }

  private 点击演化(): void {
    if (this.正在演化 === true) return
    let 模式 = this.模式选择.value
    if (模式 !== '瘦身分段' && 模式 !== '风格转译' && 模式 !== '抽签变体' && 模式 !== '拍平正文') return
    let 范围值 = this.范围选择.value
    let targetIndex = 范围值 === '' ? null : Number(范围值)
    this.派发事件('触发演化', {
      mode: 模式,
      targetIndex: targetIndex !== null && Number.isInteger(targetIndex) ? targetIndex : null,
      theoryHint: this.理论输入.value,
      instruction: this.指令输入.value,
    })
  }
}
