import { 创建SVG元素, 创建元素 } from '../../../global/tools/create-element'
import type { 演化节点 } from './works-data'

export function 创建分数折线图(
  节点列表: 演化节点[],
  选择步骤: (序号: number) => void,
): { 容器: HTMLElement; 节点组列表: SVGGElement[] } {
  let 宽度 = 340
  let 高度 = 112
  let 左边距 = 30
  let 右边距 = 30
  let 上边距 = 24
  let 下边距 = 28

  let 最低分 = Math.min(...节点列表.map((节点) => 节点.分数))
  let 最高分 = Math.max(...节点列表.map((节点) => 节点.分数))
  let 下界 = Math.max(40, Math.floor((最低分 - 6) / 5) * 5)
  let 上界 = Math.min(100, Math.ceil((最高分 + 4) / 5) * 5)
  let 分差 = Math.max(10, 上界 - 下界)

  let 算坐标 = (序号: number, 分数: number): { x: number; y: number } => {
    let 横向比例 = 节点列表.length <= 1 ? 0.5 : 序号 / (节点列表.length - 1)
    let x = 左边距 + 横向比例 * (宽度 - 左边距 - 右边距)
    let 纵向比例 = (分数 - 下界) / 分差
    let y = 高度 - 下边距 - 纵向比例 * (高度 - 上边距 - 下边距)
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
  }

  let 坐标列表 = 节点列表.map((节点, 序号) => 算坐标(序号, 节点.分数))
  let 折线路径 = 坐标列表.map((点, 序号) => `${序号 === 0 ? 'M' : 'L'}${String(点.x)},${String(点.y)}`).join(' ')

  let 节点组列表: SVGGElement[] = 节点列表.map((节点, 序号) => {
    let 点 = 坐标列表[序号]
    if (点 === undefined) throw new Error('坐标计算失败')
    let 是终点 = 序号 === 节点列表.length - 1
    let 主色 = 是终点 ? 'var(--落地-红膜)' : 序号 === 0 ? 'var(--落地-文字)' : 'var(--落地-铅笔)'

    let 光环 = 创建SVG元素('circle', {
      class: 'node-ring',
      cx: 点.x,
      cy: 点.y,
      r: 9.5,
      fill: 'none',
      stroke: 'var(--落地-红膜)',
      'stroke-width': 1.5,
      'stroke-dasharray': '3 2',
    })

    let 圆点 = 创建SVG元素('circle', {
      cx: 点.x,
      cy: 点.y,
      r: 是终点 ? 5.5 : 4.5,
      fill: 是终点 ? 'var(--落地-红膜)' : 'var(--落地-纸面)',
      stroke: 主色,
      'stroke-width': 2,
    })

    let 分数标签 = 创建SVG元素('text', {
      x: 点.x,
      y: 点.y - 11,
      'font-size': 11,
      'font-weight': 是终点 ? '700' : '400',
      fill: 主色,
      'text-anchor': 'middle',
    })
    分数标签.textContent = String(节点.分数)

    let 步骤标签 = 创建SVG元素('text', {
      x: 点.x,
      y: 高度 - 6,
      'font-size': 10,
      fill: 是终点 ? 'var(--落地-红膜)' : 'var(--落地-次要文字)',
      'text-anchor': 'middle',
    })
    步骤标签.textContent = 节点.步骤名

    let 组 = 创建SVG元素(
      'g',
      { class: 'chart-node', role: 'button', tabindex: 0, 'aria-label': `${节点.步骤名}，${String(节点.分数)}分` },
      [创建SVG元素('circle', { cx: 点.x, cy: 点.y, r: 18, fill: 'transparent' }), 光环, 圆点, 分数标签, 步骤标签],
    )
    组.onclick = (): void => 选择步骤(序号)
    组.onkeydown = (事件: KeyboardEvent): void => {
      if (事件.key === 'Enter' || 事件.key === ' ') {
        事件.preventDefault()
        选择步骤(序号)
      }
    }
    return 组
  })

  let 首点 = 坐标列表[0]
  let 尾点 = 坐标列表[坐标列表.length - 1]
  let 基准线列表: SVGElement[] = []
  if (首点 !== undefined && 尾点 !== undefined) {
    基准线列表.push(
      创建SVG元素('line', {
        x1: 左边距 - 12,
        y1: 高度 - 下边距,
        x2: 宽度 - 右边距 + 12,
        y2: 高度 - 下边距,
        stroke: 'var(--落地-线条)',
        'stroke-width': 1,
      }),
      创建SVG元素('line', {
        x1: 左边距 - 12,
        y1: 尾点.y,
        x2: 宽度 - 右边距 + 12,
        y2: 尾点.y,
        stroke: 'var(--落地-线条)',
        'stroke-width': 1,
        'stroke-dasharray': '3 3',
      }),
    )
  }

  let 图形 = 创建SVG元素(
    'svg',
    {
      class: 'mini-svg',
      viewBox: `0 0 ${String(宽度)} ${String(高度)}`,
      role: 'img',
      'aria-label': '各轮演化评分折线图',
    },
    [
      ...基准线列表,
      创建SVG元素('path', { d: 折线路径, fill: 'none', stroke: 'var(--落地-铅笔)', 'stroke-width': 2 }),
      ...节点组列表,
    ],
  )

  return { 容器: 创建元素('div', { className: 'chart-box', children: 图形 }), 节点组列表 }
}
