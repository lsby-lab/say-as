import { 计算流程布局, type 流程位置 } from '../../../model/writing/task/writing-flow-layout'
import type { 写作流程, 流程节点 } from '../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { 创建SVG元素, 创建元素 } from '../../global/tools/create-element'

export type 流程图方向 = '横向' | '纵向'
export type 流程图配置 = {
  流程?: 写作流程
  /** 步骤推进的方向。 */
  方向: 流程图方向
  /** 点击节点时，在图下方显示它的用途与参数。 */
  显示说明: boolean
}
type 发出事件类型 = { 点击节点: { 名称: string } }
type 监听事件类型 = {}

type 流程图尺寸 = { 节点宽: number; 节点高: number; 并列间距: number; 步骤间距: number }
// 横向时并列的步骤上下堆叠，节点只占一行，图才不会太高
let 尺寸表: Record<流程图方向, 流程图尺寸> = {
  横向: { 节点宽: 124, 节点高: 28, 并列间距: 6, 步骤间距: 26 },
  纵向: { 节点宽: 148, 节点高: 52, 并列间距: 16, 步骤间距: 36 },
}
let 边距 = 8

let 图表样式 = `
  .flow-node {
    position: absolute;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    padding: 6px 10px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-中);
    background: var(--卡片背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }
  .flow-node[data-direction='横向'] { flex-direction: row; align-items: center; justify-content: space-between; gap: 6px; padding: 0 8px; }
  .flow-node[data-direction='横向'] span:last-child { flex-shrink: 0; }
  .flow-node:focus-visible { outline: none; box-shadow: var(--聚焦环); }
  .flow-node span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .flow-node[data-status='等待'] { border: 1px dashed var(--次要文字颜色); color: var(--次要文字颜色); }
  .flow-node[data-status='运行中'] { border-color: var(--主色调); background: var(--主色调-极淡); animation: flow-pulse 1.4s ease-in-out infinite; }
  .flow-node[data-status='完成'] { border-color: var(--成功颜色); }
  .flow-node[data-status='失败'] { border-color: var(--错误颜色); }
  .flow-node[data-selected='true'] { box-shadow: var(--聚焦环); }
  @keyframes flow-pulse { 50% { box-shadow: var(--聚焦环); } }
  @media (prefers-reduced-motion: reduce) { .flow-node { animation: none !important; } }
`

function 格式化秒(毫秒: number): string {
  return `${(毫秒 / 1000).toFixed(1)} 秒`
}

function 描述节点状态(节点: 流程节点): string {
  let 耗时 = 节点.耗时毫秒 === null ? '' : ` ${格式化秒(节点.耗时毫秒)}`
  return `${节点.状态}${耗时}`
}

/** 显示写作流程图和每一步的进度。 */
export class 写作流程图组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-flow-chart', this)
  }

  private 配置: 流程图配置
  private 流程: 写作流程 | null
  private 选中名称: string | null = null
  private 画布 = 创建元素('div', { style: { position: 'relative', margin: '0 auto' } })
  private 滚动区 = 创建元素('div', { style: { overflow: 'auto', padding: '4px 0' }, children: this.画布 })
  /** 画面当前对准的位置：某个节点，或整张图的中央；尚未对准时为 undefined。 */
  private 已对准: string | null | undefined = undefined
  private 说明区 = 创建元素('div', { style: { display: 'none' } })

  public constructor(配置: 流程图配置) {
    super()
    this.配置 = 配置
    this.流程 = 配置.流程 ?? null
  }

  /** 更新同一张图的进度。 */
  public 设置流程(流程: 写作流程 | null): void {
    this.流程 = 流程
    this.渲染()
  }

  /** 换成另一张图，不保留选中的节点和滚动位置。 */
  public 切换流程(流程: 写作流程 | null): void {
    this.选中名称 = null
    this.已对准 = undefined
    this.设置流程(流程)
  }

  protected override 当加载时(): void {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'block'
    宿主样式.minWidth = '0'
    this.shadow.replaceChildren(创建元素('style', { textContent: 图表样式 }), this.滚动区, this.说明区)
    this.已对准 = undefined
    if (this.配置.方向 === '横向') this.滚动区.style.maxHeight = '300px'
    this.渲染()
  }

  private 渲染(): void {
    let 流程 = this.流程
    if (流程 === null) {
      this.画布.replaceChildren()
      this.说明区.style.display = 'none'
      return
    }
    let { 位置表, 连线列表, 层数, 最大列数 } = 计算流程布局(流程)
    let 横向 = this.配置.方向 === '横向'
    let { 节点宽, 节点高, 并列间距, 步骤间距 } = 尺寸表[this.配置.方向]
    let 横向步长 = 节点宽 + (横向 ? 步骤间距 : 并列间距)
    let 纵向步长 = 节点高 + (横向 ? 并列间距 : 步骤间距)
    let 宽 = 边距 * 2 + 节点宽 + (横向 ? 层数 - 1 : 最大列数 - 1) * 横向步长
    let 高 = 边距 * 2 + 节点高 + (横向 ? 最大列数 - 1 : 层数 - 1) * 纵向步长
    this.画布.style.width = `${String(宽)}px`
    this.画布.style.height = `${String(高)}px`

    let 取坐标 = (位置: 流程位置): { x: number; y: number } => ({
      x: 边距 + (横向 ? 位置.层 : 位置.列) * 横向步长,
      y: 边距 + (横向 ? 位置.列 : 位置.层) * 纵向步长,
    })
    let 状态表 = new Map(流程.节点列表.map((项) => [项.名称, 项.状态]))
    let 连线 = 连线列表.map((边) => {
      let 路径 = 边.途经.map((位置, 序号) => {
        let 点 = 取坐标(位置)
        if (横向) {
          let y = 点.y + 节点高 / 2
          let 前一位置 = 边.途经[序号 - 1]
          if (前一位置 === undefined) return `M${String(点.x + 节点宽)} ${String(y)}`
          let 起y = 取坐标(前一位置).y + 节点高 / 2
          let 中x = 点.x - 步骤间距 / 2
          let 横弯 = `C${String(中x)} ${String(起y)} ${String(中x)} ${String(y)} ${String(点.x)} ${String(y)}`
          return 序号 === 边.途经.length - 1 ? 横弯 : `${横弯} H${String(点.x + 节点宽)}`
        }
        let x = 点.x + 节点宽 / 2
        let 上一位置 = 边.途经[序号 - 1]
        if (上一位置 === undefined) return `M${String(x)} ${String(点.y + 节点高)}`
        let 上一点 = 取坐标(上一位置)
        let 起x = 上一点.x + 节点宽 / 2
        let 中y = 点.y - 步骤间距 / 2
        let 弯 = `C${String(起x)} ${String(中y)} ${String(x)} ${String(中y)} ${String(x)} ${String(点.y)}`
        // 中间的空位没有节点，直线穿过这一层
        return 序号 === 边.途经.length - 1 ? 弯 : `${弯} V${String(点.y + 节点高)}`
      })
      return 创建SVG元素('path', {
        d: 路径.join(' '),
        fill: 'none',
        stroke: 状态表.get(边.从) === '完成' ? 'var(--成功颜色)' : 'var(--边框颜色)',
        'stroke-width': 1.5,
      })
    })
    let 线层 = 创建SVG元素('svg', { width: 宽, height: 高, 'aria-hidden': 'true' }, 连线)
    线层.style.position = 'absolute'
    线层.style.inset = '0'

    let 节点们 = 流程.节点列表.map((节点) => {
      let 位置 = 位置表.get(节点.名称)
      if (位置 === undefined) throw new Error(`流程图缺少节点：${节点.名称}`)
      let 坐标 = 取坐标(位置)
      let 按钮 = 创建元素('button', {
        type: 'button',
        className: 'flow-node',
        title: `${节点.名称}：${描述节点状态(节点)}`,
        style: {
          left: `${String(坐标.x)}px`,
          top: `${String(坐标.y)}px`,
          width: `${String(节点宽)}px`,
          height: `${String(节点高)}px`,
        },
        onclick: (): void => {
          // 说明区可以再点一次收起；只用于定位时，重复点击仍保持选中
          let 收起 = this.配置.显示说明 && this.选中名称 === 节点.名称
          this.选中名称 = 收起 ? null : 节点.名称
          this.渲染()
          this.派发事件('点击节点', { 名称: 节点.名称 })
        },
        children: [
          创建元素('span', { textContent: 节点.名称, style: { fontSize: 横向 ? '12px' : '13px', fontWeight: '600' } }),
          创建元素('span', {
            textContent:
              横向 && 节点.耗时毫秒 !== null && 节点.状态 === '完成' ? 格式化秒(节点.耗时毫秒) : 描述节点状态(节点),
            style: { fontSize: '11px', color: 'var(--次要文字颜色)' },
          }),
        ],
      })
      按钮.dataset['status'] = 节点.状态
      按钮.dataset['direction'] = this.配置.方向
      按钮.dataset['selected'] = String(this.选中名称 === 节点.名称)
      按钮.setAttribute('aria-pressed', String(this.选中名称 === 节点.名称))
      return 按钮
    })
    this.画布.replaceChildren(线层, ...节点们)
    this.渲染说明(流程.节点列表.find((项) => 项.名称 === this.选中名称))

    let 当前 = 流程.节点列表.find((项) => 项.状态 === '运行中' || 项.状态 === '失败')?.名称
    let 当前位置 = 当前 === undefined ? undefined : 位置表.get(当前)
    let 默认中心 = { x: 横向 ? 0 : 宽 / 2, y: 横向 ? 高 / 2 : 0 }
    let 坐标 = 当前位置 === undefined ? null : 取坐标(当前位置)
    this.对准(当前 ?? null, 坐标 === null ? 默认中心 : { x: 坐标.x + 节点宽 / 2, y: 坐标.y + 节点高 / 2 })
  }

  /** 图比画面大时，让正在进行的一步保持可见；同一步只对准一次，不妨碍用户自己滚动。 */
  private 对准(目标: string | null, 中心: { x: number; y: number }): void {
    // 两步之间会短暂没有运行中的节点，此时留在原处
    if (this.已对准 === 目标 || (目标 === null && this.已对准 !== undefined)) return
    this.已对准 = 目标
    window.requestAnimationFrame((): void => {
      this.滚动区.scrollLeft = 中心.x - this.滚动区.clientWidth / 2
      this.滚动区.scrollTop = 中心.y - this.滚动区.clientHeight / 2
    })
  }

  private 渲染说明(节点: 流程节点 | undefined): void {
    if (节点 === undefined || this.配置.显示说明 === false) {
      this.说明区.style.display = 'none'
      return
    }
    this.说明区.style.display = 'block'
    this.说明区.replaceChildren(
      创建元素('div', {
        style: {
          marginTop: 'var(--间距-3)',
          padding: 'var(--间距-3)',
          borderRadius: 'var(--圆角-中)',
          background: 'var(--面板背景颜色)',
          border: '1px solid var(--边框颜色)',
          fontSize: '13px',
          lineHeight: '1.6',
        },
        children: [
          创建元素('strong', { textContent: `${节点.名称}（${节点.类型}）` }),
          创建元素('div', { textContent: 节点.用途, style: { color: 'var(--次要文字颜色)' } }),
          创建元素('pre', {
            textContent: 节点.参数,
            style: { margin: '8px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: '12px' },
          }),
        ],
      }),
    )
  }
}
