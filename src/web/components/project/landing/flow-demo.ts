import type { 写作流程 } from '../../../../model/writing/writing-task-contract'
import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 写作流程图组件 } from '../writing-flow-chart'

type 发出事件类型 = {}
type 监听事件类型 = {}

export let 演示要求 = '写一段两个同事商量谁去跟老板提加班费的短剧。'

function 演示步骤(名称: string, 类型: string, 用途: string): 写作流程['节点列表'][number] {
  return { 名称, 类型, 用途, 参数: '', 状态: '完成', 耗时毫秒: null }
}

let 演示流程: 写作流程 = {
  节点列表: [
    演示步骤('内容', '内容构建', '想清楚有哪些人、发生了什么、先后如何'),
    演示步骤('叙事', '叙事大纲', '安排场景与讲述的先后'),
    演示步骤('话步', '话步规划', '决定谁在什么时候说哪件事'),
    演示步骤('呈现_陈默', '言语呈现', '决定陈默的话怎么呈现'),
    演示步骤('呈现_赵晓', '言语呈现', '决定赵晓的话怎么呈现'),
    演示步骤('礼貌_陈默', '礼貌策略', '陈默怕得罪人，说话绕着走'),
    演示步骤('礼貌_赵晓', '礼貌策略', '赵晓不客气，直接推给对方'),
    演示步骤('韵律_陈默', '韵律封装', '决定陈默的句子长短与停顿'),
    演示步骤('韵律_赵晓', '韵律封装', '决定赵晓的句子长短与停顿'),
    演示步骤('成文', '成文渲染', '按以上安排写成正文'),
  ],
  边列表: [
    { 从: '内容', 到: '叙事' },
    { 从: '叙事', 到: '话步' },
    { 从: '话步', 到: '呈现_陈默' },
    { 从: '话步', 到: '呈现_赵晓' },
    { 从: '呈现_陈默', 到: '礼貌_陈默' },
    { 从: '呈现_赵晓', 到: '礼貌_赵晓' },
    { 从: '礼貌_陈默', 到: '韵律_陈默' },
    { 从: '礼貌_赵晓', 到: '韵律_赵晓' },
    { 从: '韵律_陈默', 到: '成文' },
    { 从: '韵律_赵晓', 到: '成文' },
  ],
}

let 流程演示样式 = `
  :host { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 24px 64px; }
  h2, p { margin: 0; }
  .text { position: sticky; top: 64px; align-self: start; }
  h2 { font-size: clamp(26px, 3.2vw, 40px); font-weight: 800; line-height: 1.3; letter-spacing: -0.01em; }
  .intro { margin-top: 18px; font-family: var(--宋体); font-size: 17px; line-height: 1.9; color: var(--正文颜色); }
  .note { margin-top: 28px; padding: 14px 18px; border-left: 2px solid var(--主色调); background: var(--卡片背景颜色); }
  .note p { margin-top: 2px; font-size: 15px; line-height: 1.7; color: var(--正文颜色); }
  .caption { margin-bottom: 12px; font-size: 13px; text-align: center; color: var(--次要文字颜色); }
  @media (max-width: 1024px) {
    :host { display: block; }
    .text { display: contents; }
    .note { position: sticky; top: 12px; z-index: 1; margin-bottom: 24px; }
  }
`

/** 落地页示例：一次写作规划出的步骤（有删减），点击步骤可查看它负责什么。 */
export class 流程演示组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-flow-demo', this)
  }

  private 步骤名 = 创建元素('strong')
  private 步骤用途 = 创建元素('p')
  private 流程图 = new 写作流程图组件({ 流程: 演示流程, 方向: '纵向', 显示说明: false })

  protected override 当加载时(): void {
    this.流程图.监听发出事件('点击节点', (事件): void => this.显示步骤(事件.detail.名称))
    this.显示步骤('礼貌_陈默')
    this.shadow.append(
      创建元素('style', { textContent: 流程演示样式 }),
      创建元素('div', {
        className: 'text',
        children: [
          创建元素('h2', { textContent: '这段对话是怎么写出来的' }),
          创建元素('p', {
            className: 'intro',
            textContent: '陈默和赵晓各有一套说话的安排，最后才合到一起写成正文。点一下步骤，看它在做什么。',
          }),
          创建元素('div', { className: 'note', ariaLive: 'polite', children: [this.步骤名, this.步骤用途] }),
        ],
      }),
      创建元素('div', {
        children: [创建元素('p', { className: 'caption', textContent: '规划出的步骤，有删减' }), this.流程图],
      }),
    )
  }

  private 显示步骤(名称: string): void {
    let 节点 = 演示流程.节点列表.find((项) => 项.名称 === 名称)
    if (节点 === undefined) throw new Error(`演示流程缺少步骤：${名称}`)
    this.步骤名.textContent = 节点.名称
    this.步骤用途.textContent = 节点.用途
  }
}
