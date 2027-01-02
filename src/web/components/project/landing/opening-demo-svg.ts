import { 创建SVG元素, 创建元素 } from '../../../global/tools/create-element'

let 引号网点坐标: [number, number, number][] = [
  [330, 360, 26],
  [390, 360, 26],
  [450, 360, 26],
  [310, 420, 28],
  [370, 420, 32],
  [430, 420, 28],
  [300, 480, 26],
  [360, 480, 32],
  [420, 480, 26],
  [310, 540, 24],
  [370, 540, 26],
  [420, 540, 22],
  [310, 600, 22],
  [355, 600, 20],
  [280, 650, 18],
  [320, 650, 16],
  [580, 360, 26],
  [640, 360, 26],
  [700, 360, 26],
  [560, 420, 28],
  [620, 420, 32],
  [680, 420, 28],
  [550, 480, 26],
  [610, 480, 32],
  [670, 480, 26],
  [560, 540, 24],
  [620, 540, 26],
  [670, 540, 22],
  [560, 600, 22],
  [605, 600, 20],
  [530, 650, 18],
  [570, 650, 16],
]

export function 创建言说圆印(): SVGSVGElement {
  return 创建SVG元素(
    'svg',
    { class: 'voice-seal', viewBox: '0 0 1000 1000', role: 'img', 'aria-label': '由印刷网点构成的双引号印记' },
    [
      创建SVG元素('circle', { class: 'disc', cx: 500, cy: 500, r: 462 }),
      创建SVG元素(
        'g',
        { class: 'dots', fill: 'none', 'stroke-linecap': 'round' },
        引号网点坐标.map(([x, y, 半径], 序号) => {
          let 路径 = 创建SVG元素('path', { 'stroke-width': 半径 * 1.5, d: `M${String(x)},${String(y)}h0.01` })
          路径.style.setProperty('--i', String(序号))
          return 路径
        }),
      ),
      创建SVG元素('g', { class: 'ring', fill: 'none', stroke: 'currentColor' }, [
        创建SVG元素('circle', { cx: 500, cy: 500, r: 496, 'stroke-width': 4 }),
        创建SVG元素('circle', { cx: 500, cy: 500, r: 479, 'stroke-width': 22, 'stroke-dasharray': '3 47.16' }),
      ]),
    ],
  )
}

export function 创建套准标记(): SVGSVGElement {
  return 创建SVG元素('svg', { viewBox: '0 0 19 19' }, [
    创建SVG元素('circle', { cx: 9.5, cy: 9.5, r: 5.5 }),
    创建SVG元素('path', { d: 'M9.5 0v19M0 9.5h19' }),
  ])
}

export type 折线图结果 = { 容器: HTMLElement; 节点列表: { 序号: number; 圆点: SVGElement }[] }

export function 创建迷你折线图(前往步骤: (事件: MouseEvent, 步骤序号: number) => void): 折线图结果 {
  let 节点列表: { 序号: number; 圆点: SVGElement }[] = []
  let 节点配置列表: {
    节点序号: number
    对应步骤: number
    x: number
    y: number
    ly: number
    标: string
    线色: string
    粗?: boolean
  }[] = [
    { 节点序号: 1, 对应步骤: 0, x: 22, y: 94, ly: 110, 标: '58', 线色: 'var(--落地-文字)' },
    { 节点序号: 2, 对应步骤: 1, x: 80, y: 74, ly: 90, 标: '67', 线色: 'var(--落地-铅笔)' },
    { 节点序号: 3, 对应步骤: 2, x: 138, y: 56, ly: 43, 标: '75', 线色: 'var(--落地-铅笔)' },
    { 节点序号: 4, 对应步骤: 3, x: 196, y: 40, ly: 27, 标: '82', 线色: 'var(--落地-铅笔)' },
    { 节点序号: 5, 对应步骤: 4, x: 254, y: 26, ly: 14, 标: '87', 线色: 'var(--落地-铅笔)' },
    { 节点序号: 6, 对应步骤: 5, x: 314, y: 14, ly: 8, 标: '93', 线色: 'var(--落地-红膜)', 粗: true },
  ]

  let 节点组列表 = 节点配置列表.map((配置) => {
    let 圆点 = 创建SVG元素('circle', {
      cx: 配置.x,
      cy: 配置.y,
      r: 配置.节点序号 === 6 ? 5.5 : 4.5,
      fill: 配置.节点序号 === 6 ? 'var(--落地-红膜)' : 'var(--落地-纸面)',
      stroke: 配置.线色,
      'stroke-width': 2,
    })
    节点列表.push({ 序号: 配置.节点序号, 圆点 })
    let 文本 = 创建SVG元素('text', {
      x: 配置.x,
      y: 配置.ly,
      'font-size': 10,
      'font-weight': 配置.粗 === true ? '700' : '400',
      fill: 配置.线色,
      'text-anchor': 'middle',
    })
    文本.textContent = 配置.标
    let 组 = 创建SVG元素('g', { class: 'chart-node' }, [圆点, 文本])
    组.onclick = (事件: MouseEvent): void => 前往步骤(事件, 配置.对应步骤)
    return 组
  })

  let 图形 = 创建SVG元素(
    'svg',
    { class: 'mini-svg', viewBox: '0 0 340 116', role: 'img', 'aria-label': '58分到93分演化折线图' },
    [
      创建SVG元素('line', {
        x1: 12,
        y1: 20,
        x2: 328,
        y2: 20,
        stroke: 'var(--落地-红膜)',
        'stroke-width': 1.2,
        'stroke-dasharray': '4 4',
      }),
      创建SVG元素('polyline', {
        points: '22,94 80,74 138,56 196,40 254,26 314,14',
        fill: 'none',
        stroke: 'var(--落地-铅笔)',
        'stroke-width': 2,
      }),
      ...节点组列表,
    ],
  )

  let 容器 = 创建元素('div', {
    className: 'mini-chart-box',
    children: [
      创建元素('div', {
        className: 'mini-chart-head',
        children: [
          创建元素('span', { textContent: '演化轨迹（点击跳转）' }),
          创建元素('strong', { textContent: '及格线 90 分' }),
        ],
      }),
      图形,
    ],
  })

  return { 容器, 节点列表 }
}
