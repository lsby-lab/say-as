import { z } from 'zod'
import { 全部理论 } from '../../../model/writing/index'
import { 组件基类 } from '../../base/base'
import { 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 滚动容器 } from '../general/base/scroll-container'

export type 演化数组项 = string | string[]
export type 迭代操作模式 = '瘦身分段' | '风格转译' | '抽签变体' | '拍平正文'

export type 迭代触发详情 = Readonly<{
  mode: 迭代操作模式
  targetIndex: number | null
  theoryHint: string
  instruction: string
}>

type 发出事件类型 = { 数组变更: { items: 演化数组项[] }; 触发迭代: 迭代触发详情 }
type 监听事件类型 = {}

let 演化数组Schema = z.array(z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]))

let 画布样式 = `
  .canvas-root { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .canvas-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: var(--间距-2) var(--间距-3);
    border-bottom: 1px solid var(--边框颜色);
    flex-shrink: 0;
  }
  .canvas-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 260px;
    flex: 1 1 0;
    min-height: 0;
  }
  .head-title { font-size: 13px; font-weight: 500; }
  .head-actions { display: flex; gap: 6px; align-items: center; }
  .mini-btn {
    padding: 3px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--卡片背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .mini-btn[data-active='true'] { border-color: var(--主色调); background: var(--主色调-极淡); }
  .canvas-scroll { min-width: 0; min-height: 0; height: 100%; }
  .canvas-list { display: flex; flex-direction: column; gap: 8px; padding: var(--间距-3); }
  .empty-tip { padding: 24px 12px; text-align: center; font-size: 13px; color: var(--次要文字颜色); }
  .block-card {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-中);
    background: var(--卡片背景颜色);
  }
  .block-card[data-selected='true'] { border-color: var(--主色调); }
  .block-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .block-index { font-size: 11px; color: var(--次要文字颜色); }
  .block-ops { display: flex; gap: 4px; }
  .sub-list { display: flex; flex-direction: column; gap: 6px; padding-left: 10px; border-left: 2px solid var(--边框颜色); }
  .item-row { display: flex; gap: 6px; align-items: flex-start; flex-shrink: 0; }
  .block-card > .item-input { flex: none; width: 100%; }
  .item-input {
    flex: 1 1 0;
    min-width: 0;
    min-height: 46px;
    box-sizing: border-box;
    field-sizing: content;
    padding: 6px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-小);
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 13px;
    line-height: 1.5;
    resize: vertical;
  }
  .json-editor {
    width: 100%;
    min-height: 260px;
    box-sizing: border-box;
    padding: 10px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-中);
    background: var(--卡片背景颜色);
    color: var(--文字颜色);
    font-family: monospace;
    font-size: 12px;
    line-height: 1.5;
  }
  .console {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: var(--间距-3);
    border-left: 1px solid var(--边框颜色);
    background: var(--卡片背景颜色);
    overflow-y: auto;
  }
  @media (max-width: 720px) {
    .canvas-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; }
    .console { border-left: none; border-top: 1px solid var(--边框颜色); max-height: 45%; }
  }
  .console-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .console-row select, .console-row input {
    padding: 6px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-中);
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 12px;
  }
  .chip-row { display: flex; gap: 6px; flex-wrap: wrap; }
  .chip {
    padding: 2px 8px;
    border: 1px solid var(--边框颜色);
    border-radius: 999px;
    background: var(--背景颜色);
    color: var(--次要文字颜色);
    font-size: 11px;
    cursor: pointer;
  }
  .chip:hover { color: var(--文字颜色); border-color: var(--主色调); }
  .theory-detail {
    padding: 6px 8px;
    border-radius: var(--圆角-小);
    background: var(--背景颜色);
    border: 1px solid var(--边框颜色);
    font-size: 11px;
    line-height: 1.5;
    color: var(--次要文字颜色);
    max-height: 90px;
    overflow-y: auto;
  }
`

export class 写作数组画布组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-array-canvas', this)
  }

  private 当前数组: 演化数组项[] = []
  private 选中块索引: number | null = null
  private 纯JSON模式 = false
  private 正在迭代 = false

  private 标题文本 = 创建元素('span', { className: 'head-title', textContent: '命题数组画布' })
  private 切换JSON按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: 'JSON 模式' })
  private 新增项按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '加一条' })
  private 列表容器 = 创建元素('div', { className: 'canvas-list' })
  private JSON文本框 = 创建元素('textarea', { className: 'json-editor', rows: 14 })

  private 模式选择 = 创建元素('select', {
    children: (['瘦身分段', '风格转译', '抽签变体', '拍平正文'] as const).map((项) =>
      创建元素('option', { value: 项, textContent: 项 }),
    ),
  })
  private 范围标签 = 创建元素('span', { className: 'block-index', textContent: '作用范围：全篇' })
  private 理论输入 = 创建元素('input', { type: 'text', placeholder: '点选上方理论，或输入自定义风格/理论名' })
  private 理论详情框 = 创建元素('div', {
    className: 'theory-detail',
    textContent: '点选上方理论标签可查看提出人与简介',
  })
  private 指令输入 = 创建元素('input', { type: 'text', placeholder: '独立指导说明（如：更冷漠、删掉枝节）' })
  private 迭代按钮: 普通按钮

  public constructor() {
    super()
    this.style.display = 'block'
    this.style.height = '100%'
    this.style.minHeight = '0'

    this.迭代按钮 = new 普通按钮({ 文本: '迭代一步', 点击处理函数: (): void => this.触发当前迭代() })

    this.切换JSON按钮.onclick = (): void => this.切换编辑模式()
    this.新增项按钮.onclick = (): void => this.追加一条()
    this.理论输入.oninput = (): void => this.更新理论详情()
  }

  private 更新理论详情(): void {
    let 原文 = this.理论输入.value.trim()
    let 命中 = 全部理论.filter((项) => 原文.includes(项.名称))
    if (命中.length === 0) {
      this.理论详情框.textContent = 原文 === '' ? '点选上方理论标签可查看提出人与简介' : '当前为自定义理论/风格词'
      return
    }
    this.理论详情框.textContent = 命中.map((项) => `【${项.名称}】${项.出处}：${项.解释}`).join('\n')
  }

  protected override 当加载时(): void {
    let 滚动 = new 滚动容器()
    滚动.className = 'canvas-scroll'
    滚动.replaceChildren(this.列表容器)

    let 头部 = 创建元素('div', {
      className: 'canvas-head',
      children: [
        this.标题文本,
        创建元素('div', { className: 'head-actions', children: [this.新增项按钮, this.切换JSON按钮] }),
      ],
    })

    let 快捷标签行 = 创建元素('div', {
      className: 'chip-row',
      children: 全部理论.map((理论) =>
        创建元素('button', {
          type: 'button',
          className: 'chip',
          textContent: 理论.名称,
          title: `${理论.出处}\n${理论.解释}`,
          onclick: (): void => {
            let 已有 = this.理论输入.value.trim()
            if (已有.includes(理论.名称) === false) {
              this.理论输入.value = 已有 === '' ? 理论.名称 : `${已有} / ${理论.名称}`
            }
            this.更新理论详情()
          },
        }),
      ),
    })

    let 控制台 = 创建元素('div', {
      className: 'console',
      children: [
        创建元素('div', { className: 'console-row', children: [this.模式选择, this.范围标签, this.迭代按钮] }),
        快捷标签行,
        创建元素('div', { className: 'console-row', children: [this.理论输入] }),
        this.理论详情框,
        创建元素('div', { className: 'console-row', children: [this.指令输入] }),
      ],
    })
    this.理论输入.style.flex = '1 1 0'
    this.指令输入.style.flex = '1 1 0'

    let 主体 = 创建元素('div', { className: 'canvas-body', children: [滚动, 控制台] })

    this.shadow.replaceChildren(
      创建元素('style', { textContent: 画布样式 }),
      创建元素('div', { className: 'canvas-root', children: [头部, 主体] }),
    )
    this.渲染画布()
  }

  public 设置数组(数组: readonly 演化数组项[]): void {
    this.当前数组 = 数组.map((项) => (Array.isArray(项) ? [...项] : 项))
    if (this.选中块索引 !== null && this.选中块索引 >= this.当前数组.length) {
      this.选中块索引 = null
    }
    this.渲染画布()
  }

  public 获取数组(): 演化数组项[] {
    return this.当前数组
  }

  public 设置迭代中(状态: boolean): void {
    this.正在迭代 = 状态
    this.迭代按钮.设置禁用(状态)
    this.迭代按钮.设置文本(状态 ? '迭代中...' : '迭代一步')
  }

  private 切换编辑模式(): void {
    if (this.纯JSON模式 === true) {
      try {
        let 解析 = 演化数组Schema.parse(JSON.parse(this.JSON文本框.value))
        this.当前数组 = 解析
        this.纯JSON模式 = false
        this.发出数组变更()
      } catch (错误) {
        错误提示(错误 instanceof Error ? 错误.message : 'JSON 格式不合法')
        return
      }
    } else {
      this.纯JSON模式 = true
    }
    this.渲染画布()
  }

  private 追加一条(): void {
    this.当前数组 = [...this.当前数组, '新命题']
    this.发出数组变更()
    this.渲染画布()
  }

  private 发出数组变更(): void {
    this.派发事件('数组变更', { items: this.当前数组 })
  }

  private 触发当前迭代(): void {
    if (this.正在迭代 === true) return
    if (this.纯JSON模式 === true) {
      try {
        this.当前数组 = 演化数组Schema.parse(JSON.parse(this.JSON文本框.value))
        this.发出数组变更()
      } catch (错误) {
        错误提示(错误 instanceof Error ? 错误.message : 'JSON 格式不合法')
        return
      }
    }
    if (this.当前数组.length === 0) {
      错误提示('画布里还没有命题数组')
      return
    }
    let 模式 = this.模式选择.value
    if (模式 !== '瘦身分段' && 模式 !== '风格转译' && 模式 !== '抽签变体' && 模式 !== '拍平正文') return
    this.派发事件('触发迭代', {
      mode: 模式,
      targetIndex: this.选中块索引,
      theoryHint: this.理论输入.value,
      instruction: this.指令输入.value,
    })
  }

  private 渲染画布(): void {
    this.切换JSON按钮.dataset['active'] = String(this.纯JSON模式)
    this.切换JSON按钮.textContent = this.纯JSON模式 ? '卡片模式' : 'JSON 模式'
    this.新增项按钮.style.display = this.纯JSON模式 ? 'none' : 'inline-block'
    this.标题文本.textContent = `命题数组画布 · ${String(this.当前数组.length)} 块`
    this.范围标签.textContent =
      this.选中块索引 === null ? '作用范围：全篇' : `作用范围：仅第 ${String(this.选中块索引 + 1)} 块`

    if (this.纯JSON模式 === true) {
      this.JSON文本框.value = JSON.stringify(this.当前数组, null, 2)
      this.列表容器.replaceChildren(this.JSON文本框)
      return
    }

    if (this.当前数组.length === 0) {
      this.列表容器.replaceChildren(
        创建元素('div', { className: 'empty-tip', textContent: '左侧输入需求生成初始命题，或点击加一条手动编写' }),
      )
      return
    }

    this.列表容器.replaceChildren(...this.当前数组.map((项, 索引) => this.渲染块卡片(项, 索引)))
  }

  private 渲染块卡片(项: 演化数组项, 索引: number): HTMLElement {
    let 选中 = this.选中块索引 === 索引
    let 锁定按钮 = 创建元素('button', {
      type: 'button',
      className: 'mini-btn',
      textContent: 选中 ? '取消锁定' : '只改此块',
      onclick: (): void => {
        this.选中块索引 = 选中 ? null : 索引
        this.渲染画布()
      },
    })
    锁定按钮.dataset['active'] = String(选中)

    let 上移按钮 = 创建元素('button', {
      type: 'button',
      className: 'mini-btn',
      textContent: '上移',
      onclick: (): void => this.移动块(索引, -1),
    })
    let 删除按钮 = 创建元素('button', {
      type: 'button',
      className: 'mini-btn',
      textContent: '删块',
      onclick: (): void => {
        this.当前数组 = this.当前数组.filter((_, i) => i !== 索引)
        this.发出数组变更()
        this.渲染画布()
      },
    })

    let 内容区 = Array.isArray(项) ? this.渲染子数组(项, 索引) : this.渲染单句输入框(项, 索引)

    return 创建元素('div', {
      className: 'block-card',
      children: [
        创建元素('div', {
          className: 'block-head',
          children: [
            创建元素('span', { className: 'block-index', textContent: `第 ${String(索引 + 1)} 块` }),
            创建元素('div', { className: 'block-ops', children: [锁定按钮, 上移按钮, 删除按钮] }),
          ],
        }),
        内容区,
      ],
    })
  }

  private 渲染单句输入框(文本: string, 索引: number): HTMLElement {
    let 输入 = 创建元素('textarea', { className: 'item-input', rows: 2 })
    输入.value = 文本
    输入.oninput = (): void => {
      this.当前数组[索引] = 输入.value
      this.发出数组变更()
    }
    return 输入
  }

  private 渲染子数组(子项列表: string[], 块索引: number): HTMLElement {
    let 行列表 = 子项列表.map((句子, 子索引) => {
      let 输入 = 创建元素('textarea', { className: 'item-input', rows: 2 })
      输入.value = 句子
      输入.oninput = (): void => {
        let 目标 = this.当前数组[块索引]
        if (Array.isArray(目标)) {
          目标[子索引] = 输入.value
          this.发出数组变更()
        }
      }
      let 删句 = 创建元素('button', {
        type: 'button',
        className: 'mini-btn',
        textContent: '删',
        onclick: (): void => {
          let 目标 = this.当前数组[块索引]
          if (Array.isArray(目标)) {
            let 剩余 = 目标.filter((_, i) => i !== 子索引)
            if (剩余.length === 0) {
              this.当前数组 = this.当前数组.filter((_, i) => i !== 块索引)
            } else {
              this.当前数组[块索引] = 剩余
            }
            this.发出数组变更()
            this.渲染画布()
          }
        },
      })
      return 创建元素('div', { className: 'item-row', children: [输入, 删句] })
    })

    let 加句 = 创建元素('button', {
      type: 'button',
      className: 'mini-btn',
      textContent: '块内加一句',
      onclick: (): void => {
        let 目标 = this.当前数组[块索引]
        if (Array.isArray(目标)) {
          目标.push('新句子')
          this.发出数组变更()
          this.渲染画布()
        }
      },
    })

    return 创建元素('div', { className: 'sub-list', children: [...行列表, 加句] })
  }

  private 移动块(索引: number, 偏移: number): void {
    let 目标 = 索引 + 偏移
    if (目标 < 0 || 目标 >= this.当前数组.length) return
    let 副本 = [...this.当前数组]
    let 当前项 = 副本[索引]
    let 目标项 = 副本[目标]
    if (当前项 === undefined || 目标项 === undefined) return
    副本[索引] = 目标项
    副本[目标] = 当前项
    this.当前数组 = 副本
    this.发出数组变更()
    this.渲染画布()
  }
}
