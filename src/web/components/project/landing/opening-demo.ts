import { 组件基类 } from '../../../base/base'
import { 创建SVG元素, 创建元素 } from '../../../global/tools/create-element'
import { 落地页基础样式 } from './landing-style'
import { type 文本片段, 语气演进列表, type 语气演进档 } from './opening-demo-data'
import { 首屏换版样式 } from './opening-demo-style'
import { 创建套准标记, 创建言说圆印, 创建迷你折线图 } from './opening-demo-svg'

type 发出事件类型 = {}
type 监听事件类型 = {}

/** 滚动时在文本批改稿面上切换，或在无法滚动演示时列出每一版的静态对照。 */
type 展示方式 = '滚动' | '静态'
type 稿面 = {
  根: HTMLElement
  对比视口: HTMLElement
  对比网格: HTMLElement
  左栏面板: HTMLElement
  左栏标题: HTMLElement
  左栏正文: HTMLElement
  好评正文: HTMLElement
  差评正文: HTMLElement
  总评正文: HTMLElement
  右栏面板: HTMLElement
  右栏标题: HTMLElement
  右栏正文: HTMLElement
}
type 版 = { 项: HTMLLIElement; 批注: HTMLElement }

let 行程份数 = 7
let 起点 = 0.12
let 终点 = 6.35
let 每版行程 = 1.04
let 窄屏宽度 = 760

function 取项<类型>(列表: 类型[], 序号: number): 类型 {
  let 项 = 列表[序号]
  if (项 === undefined) throw new Error(`缺少第 ${String(序号)} 项`)
  return 项
}

function 渲染批改段落(容器: HTMLElement, 段落列表: 文本片段[][]): void {
  let 标注序号 = 0
  容器.replaceChildren(
    ...段落列表.map((片段组) =>
      创建元素('p', {
        children: 片段组.flatMap((片段) => {
          let 节点: HTMLElement
          if (片段.类型 === '画圈') 节点 = 创建元素('span', { className: 'mark-circle', textContent: 片段.文本 })
          else if (片段.类型 === '波浪') 节点 = 创建元素('span', { className: 'mark-wave', textContent: 片段.文本 })
          else if (片段.类型 === '删除') 节点 = 创建元素('del', { className: 'mark-del', textContent: 片段.文本 })
          else 节点 = 创建元素('span', { textContent: 片段.文本 })

          if (片段.类型 !== '正文') {
            节点.style.setProperty('--i', String(标注序号))
            标注序号 += 1
          }
          if (片段.旁注 === undefined) return [节点]
          let 旁注节点 = 创建元素('span', { className: 'mark-note', textContent: 片段.旁注 })
          旁注节点.style.setProperty('--i', String(Math.max(0, 标注序号 - 1)))
          return [节点, 旁注节点]
        }),
      }),
    ),
  )
}

function 渲染纯文本段落(容器: HTMLElement, 段落列表: string[]): void {
  容器.replaceChildren(
    ...段落列表.map((段落, 序号) => {
      let 节点 = 创建元素('p', { textContent: 段落 })
      节点.style.setProperty('--i', String(序号))
      return 节点
    }),
  )
}

/** 首屏，以及往下滚时一篇文章通过理论与批改逐步调优（每次只对比上一步与这一步）的演示。 */
export class 首屏换语气组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-opening-demo', this)
  }

  private 主稿 = this.创建稿面()
  private 版列表: 版[] = 语气演进列表.map((说明, 序号) => this.创建版(说明, 序号))
  private 折线图 = 创建迷你折线图((事件, 步骤序号) => this.前往版(事件, 步骤序号))
  private 引线折线 = 创建SVG元素('polyline', { fill: 'none', 'stroke-width': 1 })
  private 引线端点 = 创建SVG元素('circle', { r: 3.5 })
  private 引线 = 创建SVG元素('svg', { class: 'lead-line', 'aria-hidden': 'true' }, [this.引线折线, this.引线端点])
  private 纸边 = 创建元素('div', {
    className: 'margin',
    children: [this.折线图.容器, 创建元素('ol', { children: this.版列表.map((版) => 版.项) })],
  })
  private 固定区 = 创建元素('div', {
    className: 'pin',
    children: [
      this.主稿.根,
      创建元素('div', {
        className: 'frame',
        ariaHidden: 'true',
        children: [创建套准标记(), 创建套准标记(), 创建套准标记(), 创建套准标记()],
      }),
      this.引线,
      this.纸边,
    ],
  })
  private 行程 = 创建元素('div', { className: 'track', children: this.固定区 })
  private 主体 = 创建元素('div', { children: this.行程 })
  private 减少动效 = window.matchMedia('(prefers-reduced-motion: reduce)')

  private 方式: 展示方式 | null = null
  private 当前版 = 0
  private 已缩小 = false
  private 窄屏 = false
  private 缩放 = 1
  private 稿面偏移 = { x: 0, y: 0 }
  private 静态稿列表: { 外框: HTMLElement; 稿: HTMLElement }[] = []
  private 引线计时: number | undefined = undefined
  private 退场快照: HTMLElement | null = null

  protected override 当加载时(): void {
    this.获得宿主样式().display = 'block'
    this.shadow.append(创建元素('style', { textContent: 落地页基础样式 + 首屏换版样式 }), this.主体)

    let 等待下一帧 = false
    let 处理滚动 = (): void => {
      if (等待下一帧) return
      等待下一帧 = true
      window.requestAnimationFrame((): void => {
        等待下一帧 = false
        this.读取滚动位置()
      })
    }
    let 处理尺寸变化 = (): void => this.布置()
    window.addEventListener('scroll', 处理滚动, { passive: true })
    window.addEventListener('resize', 处理尺寸变化)
    this.减少动效.addEventListener('change', 处理尺寸变化)
    this.注册清理((): void => {
      window.removeEventListener('scroll', 处理滚动)
      window.removeEventListener('resize', 处理尺寸变化)
      this.减少动效.removeEventListener('change', 处理尺寸变化)
      window.clearTimeout(this.引线计时)
    })
    this.方式 = null
    this.布置()
  }

  private 创建稿面(): 稿面 {
    let 圆印 = 创建言说圆印()
    let 名称 = 创建元素('p', { className: 'name', textContent: 'Say As' })
    let 标题前半 = 创建元素('span', { textContent: '换个理论，' })
    let 标题后半 = 创建元素('span', { textContent: '换个说法' })
    let 导语段落 = 创建元素('p', {
      className: 'lead',
      textContent:
        'Say As 每次请几份不同的语言学理论来定调：有的管句式节奏，有的管叙述距离，有的管留白分寸。请来的理论不一样，AI 说出来的话就不一样——不再千篇一律，而是千人千面。',
    })
    let 导语盒 = 创建元素('div', { className: 'lead-box', children: 导语段落 })
    let 进入 = 创建元素('a', { className: 'enter', href: './main.html', textContent: '进入工作台' })
    let 看换版 = 创建元素('a', {
      className: 'peel',
      href: '#version-0',
      textContent: '看一篇文章如何逐轮调优',
      onclick: (事件: MouseEvent): void => this.前往版(事件, 0),
    })

    let 首屏封面 = 创建元素('div', {
      className: 'flow',
      children: [
        名称,
        创建元素('h1', { children: [标题前半, 标题后半] }),
        导语盒,
        创建元素('p', { className: 'acts', children: [进入, 看换版] }),
      ],
    })

    let 左栏标题 = 创建元素('span')
    let 左栏正文 = 创建元素('div', { className: 'pane-body' })
    let 好评正文 = 创建元素('p', { className: 'review-text' })
    let 差评正文 = 创建元素('p', { className: 'review-text' })
    let 总评正文 = 创建元素('p', { className: 'review-text' })
    let 点评区 = 创建元素('div', {
      className: 'pane-review',
      children: [
        创建元素('div', {
          className: 'review-item',
          children: [创建元素('span', { className: 'review-label', textContent: '写得好的' }), 好评正文],
        }),
        创建元素('div', {
          className: 'review-item is-bad',
          children: [创建元素('span', { className: 'review-label', textContent: '还要改的' }), 差评正文],
        }),
        创建元素('div', {
          className: 'review-item is-summary',
          children: [创建元素('span', { className: 'review-label', textContent: '评价' }), 总评正文],
        }),
      ],
    })

    let 左栏面板 = 创建元素('section', {
      className: 'diff-pane is-left',
      children: [创建元素('div', { className: 'pane-head', children: 左栏标题 }), 左栏正文, 点评区],
    })

    let 右栏标题 = 创建元素('span')
    let 右栏正文 = 创建元素('div', { className: 'pane-body' })
    let 右栏面板 = 创建元素('section', {
      className: 'diff-pane is-right',
      children: [创建元素('div', { className: 'pane-head', children: 右栏标题 }), 右栏正文],
    })

    let 对比网格 = 创建元素('div', { className: 'diff-grid', children: [左栏面板, 右栏面板] })
    let 对比视口 = 创建元素('div', { className: 'diff-viewport', children: 对比网格 })

    let 文本舞台 = 创建元素('div', {
      className: 'text-stage',
      children: [
        创建元素('div', {
          className: 'text-head',
          children: 创建元素('span', {
            className: 'text-scene',
            textContent: '晚上十一点，劝还在加班的朋友先去吃碗热馄饨',
          }),
        }),
        对比视口,
      ],
    })

    let 根 = 创建元素('section', { className: 'sheet', ariaLabel: 'Say As', children: [圆印, 首屏封面, 文本舞台] })
    let 稿面对象: 稿面 = {
      根,
      对比视口,
      对比网格,
      左栏面板,
      左栏标题,
      左栏正文,
      好评正文,
      差评正文,
      总评正文,
      右栏面板,
      右栏标题,
      右栏正文,
    }
    this.换上(稿面对象, 0)
    return 稿面对象
  }

  private 创建版(说明: 语气演进档, 序号: number): 版 {
    let 批注 = 创建元素('p', { textContent: 说明.批注 })
    let 链接 = 创建元素('a', {
      href: `#version-${String(序号)}`,
      textContent: 说明.名称,
      onclick: (事件: MouseEvent): void => this.前往版(事件, 序号),
    })
    return { 项: 创建元素('li', { children: [链接, 批注] }), 批注 }
  }

  private 前往版(事件: MouseEvent, 序号: number): void {
    事件.preventDefault()
    if (this.方式 === '静态') {
      取项(this.版列表, 序号).项.scrollIntoView()
      return
    }
    let 顶部 = window.scrollY + this.行程.getBoundingClientRect().top
    window.scrollTo({ top: 顶部 + (起点 + 每版行程 * (序号 + 0.45)) * this.取每份高度(), behavior: 'smooth' })
  }

  private 布置(): void {
    let 目标方式: 展示方式 = this.减少动效.matches || window.innerHeight < 520 ? '静态' : '滚动'
    if (目标方式 !== this.方式) {
      this.方式 = 目标方式
      this.已缩小 = false
      this.固定区.classList.remove('open')
      this.主稿.根.classList.remove('is-text-mode')
      this.换上(this.主稿, 0)
      this.当前版 = 0
      for (let 静态稿 of this.静态稿列表) 静态稿.外框.remove()
      this.静态稿列表 = []
      this.主体.className = 目标方式 === '滚动' ? 'live' : 'stills'
    }
    switch (目标方式) {
      case '滚动':
        this.测量()
        this.读取滚动位置()
        this.标出当前版()
        break
      case '静态':
        this.布置静态稿()
        break
    }
  }

  private 换上(稿: 稿面, 版序号: number): void {
    let 档 = 取项(语气演进列表, 版序号)
    稿.对比网格.classList.toggle('is-split', 档.是否分栏)
    稿.左栏标题.textContent = 档.左栏标题
    渲染批改段落(稿.左栏正文, 档.左栏段落)
    稿.好评正文.textContent = 档.好的
    稿.差评正文.textContent = 档.不好的
    稿.总评正文.textContent = 档.评价
    if (档.是否分栏 === true) {
      稿.右栏标题.textContent = 档.右栏标题
      渲染纯文本段落(稿.右栏正文, 档.右栏段落)
    }
  }

  private 换到版(目标版: number): void {
    if (目标版 === this.当前版) return
    let 之前版 = this.当前版
    if (this.退场快照 !== null) {
      this.退场快照.remove()
      this.退场快照 = null
    }
    for (let 动画 of this.主稿.对比网格.getAnimations()) {
      if (动画.id === 'slide') 动画.cancel()
    }

    let 视口宽 = this.主稿.对比视口.clientWidth
    let 可以横滑 = this.减少动效.matches === false && this.已缩小 === true && this.窄屏 === false && 视口宽 > 0

    if (可以横滑 === true) {
      let 步长 = (视口宽 + 24) / 2
      let 时长 = { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)' }
      let 克隆 = this.主稿.对比网格.cloneNode(true)
      if (克隆 instanceof HTMLElement) {
        克隆.classList.add('is-ghost')
        克隆.setAttribute('aria-hidden', 'true')
        this.主稿.对比视口.append(克隆)
        this.退场快照 = 克隆

        let 退场位移 = 0
        let 进场位移 = 0
        if (之前版 === 0 && 目标版 === 1) {
          退场位移 = -步长 / 2
          进场位移 = 步长 / 2
        } else if (目标版 === 0) {
          退场位移 = 步长 / 2
          进场位移 = -步长 / 2
        } else {
          let 向左 = 目标版 > 之前版
          退场位移 = 向左 === true ? -步长 : 步长
          进场位移 = 向左 === true ? 步长 : -步长
        }

        // 旧稿盖在新稿上面，两者底色和边框不同；边滑边淡出，避免滑到位后移除旧稿时突然变色。
        克隆.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 时长.duration,
          easing: 'ease-in-out',
          fill: 'forwards',
        })

        let 退场 = 克隆.animate(
          [{ transform: 'translateX(0)' }, { transform: `translateX(${String(退场位移)}px)` }],
          时长,
        )
        退场.onfinish = (): void => {
          克隆.remove()
          if (this.退场快照 === 克隆) this.退场快照 = null
        }

        this.换上(this.主稿, 目标版)
        this.当前版 = 目标版
        this.主稿.对比网格.animate(
          [{ transform: `translateX(${String(进场位移)}px)` }, { transform: 'translateX(0)' }],
          { ...时长, id: 'slide' },
        )
        return
      }
    }

    this.换上(this.主稿, 目标版)
    this.当前版 = 目标版
  }

  private 标出当前版(): void {
    let 当前档 = 取项(语气演进列表, this.当前版)
    this.版列表.forEach((版, 序号) => {
      版.项.classList.toggle('on', 序号 <= this.当前版)
      版.项.classList.toggle('now', 序号 === this.当前版)
    })

    this.折线图.节点列表.forEach((节点) => {
      if (节点.序号 === 当前档.折线节点序号) {
        节点.圆点.setAttribute('r', '7')
        节点.圆点.setAttribute('fill', 节点.序号 === 6 ? 'var(--落地-红膜)' : 'var(--落地-铅笔)')
      } else {
        节点.圆点.setAttribute('r', 节点.序号 === 6 ? '5.5' : '4.5')
        节点.圆点.setAttribute('fill', 节点.序号 === 6 ? 'var(--落地-红膜)' : 'var(--落地-纸面)')
      }
    })

    this.引线.classList.remove('on')
    window.clearTimeout(this.引线计时)
    this.引线计时 = window.setTimeout((): void => this.画引线(), 420)
  }

  private 画引线(): void {
    if (this.已缩小 === false || this.方式 !== '滚动' || this.窄屏) return
    let 固定框 = this.固定区.getBoundingClientRect()
    let 目标区 = (this.当前版 === 0 ? this.主稿.对比网格 : this.主稿.右栏面板).getBoundingClientRect()
    let 批注框 = 取项(this.版列表, this.当前版).批注.getBoundingClientRect()
    let 右边 = this.稿面偏移.x + this.主稿.根.offsetWidth * this.缩放
    let 底边 = this.稿面偏移.y + this.主稿.根.offsetHeight * this.缩放
    let x = Math.min(目标区.right - 固定框.left + 8, 右边 - 16)
    let y = Math.min(目标区.top + 目标区.height / 2 - 固定框.top, 底边 - 16)
    let 折点 = [
      [x, y],
      [右边 + 22, y],
      [批注框.left - 固定框.left - 10, 批注框.top - 固定框.top + 16],
    ]
    this.引线折线.setAttribute('points', 折点.map((点) => 点.join(',')).join(' '))
    this.引线端点.setAttribute('cx', String(x))
    this.引线端点.setAttribute('cy', String(y))
    this.引线.classList.add('on')
  }

  private 取每份高度(): number {
    return (this.行程.offsetHeight - this.固定区.offsetHeight) / 行程份数
  }

  private 读取滚动位置(): void {
    if (this.方式 !== '滚动') return
    let 进度 = -this.行程.getBoundingClientRect().top / this.取每份高度()
    let 要缩小 = 进度 >= 起点 && 进度 < 终点
    let 目标版 = 要缩小 ? Math.min(语气演进列表.length - 1, Math.floor((进度 - 起点) / 每版行程)) : 0
    let 有变化 = 目标版 !== this.当前版 || 要缩小 !== this.已缩小
    this.已缩小 = 要缩小
    this.固定区.classList.toggle('open', 要缩小)
    this.主稿.根.classList.toggle('is-text-mode', 要缩小)
    this.换到版(目标版)
    if (有变化) this.标出当前版()
  }

  private 测量(): void {
    let { clientWidth: 宽, clientHeight: 高 } = this.固定区
    this.窄屏 = 宽 <= 窄屏宽度 || 宽 < 高 * 0.9
    this.固定区.classList.toggle('tall', this.窄屏)
    this.缩放 = this.窄屏 ? Math.min(0.8, (高 - 268) / 高) : Math.min(0.72, (宽 - 380) / 宽)
    let 稿宽 = 宽 * this.缩放
    let 稿高 = 高 * this.缩放
    this.稿面偏移 = this.窄屏 ? { x: (宽 - 稿宽) / 2, y: 30 } : { x: 44, y: (高 - 稿高) / 2 }
    let { x, y } = this.稿面偏移
    let 尺寸表: Record<string, number> = {
      '--w': 宽,
      '--h': 高,
      '--tx': x,
      '--ty': y,
      '--mx': this.窄屏 ? 20 : x + 稿宽 + 52,
      '--my': this.窄屏 ? y + 稿高 + 34 : y,
      '--mw': this.窄屏 ? 宽 - 40 : 宽 - x - 稿宽 - 80,
    }
    this.固定区.style.setProperty('--s', String(this.缩放))
    for (let [名称, 值] of Object.entries(尺寸表)) this.固定区.style.setProperty(名称, `${String(值)}px`)
  }

  private 布置静态稿(): void {
    let 窄 = window.innerWidth <= 窄屏宽度
    let 宽 = 窄 ? 390 : 1240
    let 高 = 窄 ? 720 : 800
    if (this.静态稿列表.length === 0) {
      this.静态稿列表 = this.版列表.map((版, 序号) => {
        let 稿 = this.创建稿面()
        稿.根.classList.add('is-text-mode')
        this.换上(稿, 序号)
        let 外框 = 创建元素('div', { className: 'still', inert: true, ariaHidden: 'true', children: 稿.根 })
        版.项.prepend(外框)
        return { 外框, 稿: 稿.根 }
      })
    }
    for (let { 外框, 稿 } of this.静态稿列表) {
      外框.style.aspectRatio = `${String(宽)} / ${String(高)}`
      稿.style.width = `${String(宽)}px`
      稿.style.height = `${String(高)}px`
      稿.style.transform = `scale(${String(外框.clientWidth / 宽)})`
    }
  }
}
