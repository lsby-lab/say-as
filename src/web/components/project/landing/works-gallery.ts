import { 组件基类 } from '../../../base/base'
import { 提示管理器 } from '../../../global/manager/hint-manager'
import { 创建元素 } from '../../../global/tools/create-element'
import { 落地页基础样式 } from './landing-style'
import { 创建单理论词, 创建评价标签词 } from './theory-term'
import { 创建分数折线图 } from './works-chart'
import { type 模型演化对照, type 演化节点, type 题目, 题目列表 } from './works-data'
import { 作品对比样式 } from './works-gallery-style'

type 发出事件类型 = {}
type 监听事件类型 = {}

function 取节点(列表: 演化节点[], 序号: number): 演化节点 {
  let 节点 = 列表[序号]
  if (节点 === undefined) throw new Error(`缺少第 ${String(序号)} 步演化节点`)
  return 节点
}

function 渲染段落(段落列表: string[]): HTMLElement {
  return 创建元素('div', {
    className: 'doc-body',
    children: 段落列表.map((段落) => 创建元素('p', { textContent: 段落 })),
  })
}

function 创建点评(标题: string, 条目列表: string[], 是否待改: boolean): HTMLElement | null {
  if (条目列表.length === 0) return null
  return 创建元素('div', {
    className: 是否待改 === true ? 'review-item is-bad' : 'review-item',
    children: [
      创建元素('span', { className: 'review-label', textContent: 标题 }),
      创建元素('ul', {
        className: 'review-list',
        children: 条目列表.map((条目) => 创建元素('li', { textContent: 条目 })),
      }),
    ],
  })
}

function 创建层(段落列表: string[], 脚注: (HTMLElement | null)[]): HTMLElement {
  return 创建元素('div', {
    className: 'layer',
    children: [
      渲染段落(段落列表),
      创建元素('div', {
        className: 'layer-foot',
        children: 创建元素('div', { className: 'layer-foot-inner', children: 脚注 }),
      }),
    ],
  })
}

function 创建初评(节点: 演化节点): (HTMLElement | null)[] {
  return [创建点评('写得好的', 节点.亮点列表, false), 创建点评('扣分点', 节点.扣分点列表, true)]
}

/** 单个模型在某一题下的完整演化交互面板。 */
class 模型演化对照块 {
  public readonly 根 = 创建元素('section', { className: 'pair' })
  private readonly 对照: 模型演化对照
  private 当前序号: number
  private 上方高度 = 0

  private readonly 节点组列表: SVGGElement[]
  private readonly 回初稿按钮: HTMLButtonElement
  private readonly 上一步按钮: HTMLButtonElement
  private readonly 下一步按钮: HTMLButtonElement
  private readonly 左层列表: HTMLElement[]
  private readonly 右层列表: HTMLElement[]
  private readonly 左栏标题 = 创建元素('span')
  private readonly 右栏标题 = 创建元素('span')
  private readonly 对比原文按钮: HTMLButtonElement
  private readonly 右栏元信息 = 创建元素('span', { className: 'side-meta' })
  private readonly 右栏卡片: HTMLElement
  private readonly 双栏: HTMLElement
  private readonly 视口: HTMLElement
  private 退场快照: HTMLElement | null = null
  public readonly 步进区: HTMLElement
  private readonly 卡片列表: HTMLElement[]
  private 正在看原文 = false

  public constructor(对照: 模型演化对照) {
    this.对照 = 对照
    let 末序号 = Math.max(0, 对照.节点列表.length - 1)
    this.当前序号 = 末序号

    let 折线图 = 创建分数折线图(对照.节点列表, (序号) => this.前往(序号))
    this.节点组列表 = 折线图.节点组列表

    this.左层列表 = 对照.节点列表.map((节点) => 创建层(节点.正文段落, 创建初评(节点)))
    this.右层列表 = 对照.节点列表.map((节点) =>
      创建层(节点.正文段落, [
        创建元素('div', { className: 'theory-list', children: 节点.理论列表.map((理论) => 创建单理论词(理论)) }),
        创建元素('p', {
          className: 'detail-action',
          textContent: 节点.改动说明 === '' ? '未经理论演化，模型按自身默认风格直接输出。' : 节点.改动说明,
        }),
      ]),
    )

    this.回初稿按钮 = 创建元素('button', {
      type: 'button',
      className: 'step-btn',
      textContent: '|< 初稿',
      onclick: (): void => this.前往(0),
    })
    this.上一步按钮 = 创建元素('button', {
      type: 'button',
      className: 'step-btn',
      textContent: '← 上一步',
      onclick: (): void => this.前往(this.当前序号 - 1),
    })
    this.下一步按钮 = 创建元素('button', {
      type: 'button',
      className: 'step-btn',
      textContent: '下一步 →',
      onclick: (): void => this.前往(this.当前序号 + 1),
    })

    this.对比原文按钮 = 创建元素('button', {
      type: 'button',
      className: 'raw-hold-btn',
      textContent: '按住看原文',
      ariaPressed: 'false',
      onpointerdown: (事件: PointerEvent): void => {
        if (事件.button !== 0 && 事件.pointerType === 'mouse') return
        this.对比原文按钮.setPointerCapture(事件.pointerId)
        this.切换看原文(true)
      },
      onpointerup: (): void => this.切换看原文(false),
      onpointercancel: (): void => this.切换看原文(false),
      onlostpointercapture: (): void => this.切换看原文(false),
      onkeydown: (事件: KeyboardEvent): void => {
        if ((事件.key === 'Enter' || 事件.key === ' ') && 事件.repeat === false) {
          事件.preventDefault()
          this.切换看原文(true)
        }
      },
      onkeyup: (事件: KeyboardEvent): void => {
        if (事件.key === 'Enter' || 事件.key === ' ') this.切换看原文(false)
      },
      onblur: (): void => this.切换看原文(false),
    })

    let 左栏卡片 = 创建元素('article', {
      className: 'doc-card is-left',
      children: [
        创建元素('div', { className: 'pane-head', children: this.左栏标题 }),
        创建元素('div', { className: 'layers', children: this.左层列表 }),
      ],
    })
    let 右栏卡片 = 创建元素('article', {
      className: 'doc-card is-theory',
      children: [
        创建元素('div', {
          className: 'pane-head',
          children: [
            创建元素('div', { className: 'pane-title-group', children: [this.右栏标题, this.对比原文按钮] }),
            this.右栏元信息,
          ],
        }),
        创建元素('div', { className: 'layers', children: this.右层列表 }),
      ],
    })
    this.右栏卡片 = 右栏卡片
    this.双栏 = 创建元素('div', { className: 'sides', children: [左栏卡片, 右栏卡片] })

    this.卡片列表 = [左栏卡片, 右栏卡片]

    this.步进区 = 创建元素('div', {
      className: 'stepper',
      children: [this.回初稿按钮, this.上一步按钮, 折线图.容器, this.下一步按钮],
    })

    this.视口 = 创建元素('div', { className: 'viewport', children: this.双栏 })

    this.根.append(this.视口)
    this.刷新视图()
  }

  /** 两栏直接铺满题干下面剩下的这一屏：先缩字号尽量全露，再按正文实际占用把剩余空间全让给脚注。 */
  public 调整高度(上方高度: number): void {
    this.上方高度 = 上方高度
    let 所有脚注 = [...this.双栏.querySelectorAll<HTMLElement>('.layer-foot')]
    for (let 脚注 of 所有脚注) 脚注.style.maxHeight = ''

    // 窄屏上下排列，随内容自然撑开。
    if (window.matchMedia('(max-width: 760px)').matches === true) {
      this.双栏.style.height = ''
      this.双栏.style.removeProperty('--字号')
      return
    }
    let 可用 = Math.max(360, window.innerHeight - 上方高度 - 24)
    this.双栏.style.height = `${String(可用)}px`

    // 第 0 步右栏不可见，不参与计算。
    let 卡片列表 = this.当前序号 === 0 ? this.卡片列表.slice(0, 1) : this.卡片列表
    let 层列表 = 卡片列表.flatMap((卡片) => [...卡片.querySelectorAll<HTMLElement>('.layer.on')])
    let 算层尺寸 = (层: HTMLElement): { 层高: number; 正文高: number; 脚注高: number } => {
      let 层高 = 层.parentElement?.clientHeight ?? 0
      let 段落列表 = [...层.querySelectorAll<HTMLElement>('.doc-body > p')]
      let 首段 = 段落列表[0]
      let 末段 = 段落列表[段落列表.length - 1]
      let 正文高 = 首段 === undefined || 末段 === undefined ? 0 : 末段.offsetTop + 末段.offsetHeight - 首段.offsetTop
      let 脚注高 = 层.querySelector<HTMLElement>('.layer-foot')?.scrollHeight ?? 0
      return { 层高, 正文高, 脚注高 }
    }

    let 字号 = 16
    this.双栏.style.setProperty('--字号', `${String(字号)}px`)
    while (
      字号 > 13 &&
      层列表.some((层) => {
        let { 层高, 正文高, 脚注高 } = 算层尺寸(层)
        return 正文高 + 脚注高 > 层高
      })
    ) {
      字号 -= 0.5
      this.双栏.style.setProperty('--字号', `${String(字号)}px`)
    }

    for (let 层 of 层列表) {
      let 脚注 = 层.querySelector<HTMLElement>('.layer-foot')
      if (脚注 === null) continue
      let { 层高, 正文高, 脚注高 } = 算层尺寸(层)
      if (层高 <= 0 || 正文高 + 脚注高 <= 层高) continue
      let 正文保底 = Math.min(正文高, Math.round(层高 * 0.48))
      let 脚注上限 = Math.max(120, 层高 - 正文保底)
      脚注.style.maxHeight = `${String(脚注上限)}px`
    }
  }

  private 前往(目标序号: number): void {
    if (目标序号 < 0 || 目标序号 >= this.对照.节点列表.length || 目标序号 === this.当前序号) return
    this.正在看原文 = false
    let 之前序号 = this.当前序号
    提示管理器.隐藏()

    // 连续点击时先收掉上一次还没走完的平移。
    this.退场快照?.remove()
    this.退场快照 = null
    for (let 动画 of this.双栏.getAnimations()) 动画.cancel()

    let 宽 = this.双栏.clientWidth
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches === true || 宽 === 0) {
      this.当前序号 = 目标序号
      this.刷新视图()
      this.调整高度(this.上方高度)
      return
    }

    let 原高度 = this.双栏.offsetHeight
    let 快照 = this.创建快照()
    this.当前序号 = 目标序号
    this.刷新视图()
    this.调整高度(this.上方高度)
    let 新高度 = this.双栏.offsetHeight

    // 和首屏一致：双栏时移动一栏的距离，单栏与双栏互换时移动半栏；窄屏上下排列，整屏移动。
    let 步长 = window.matchMedia('(max-width: 760px)').matches ? 宽 + 24 : (宽 + 24) / 2
    if (window.matchMedia('(max-width: 760px)').matches === false && (之前序号 === 0 || 目标序号 === 0)) 步长 /= 2
    let 位移 = 目标序号 > 之前序号 ? 步长 : -步长
    let 时长 = { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)' }

    // 旧画面盖在新画面上面，边滑边淡出，避免滑到位后移除时突然变色。
    快照.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 时长.duration, easing: 'ease-in-out', fill: 'forwards' })
    快照.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${String(-位移)}px)` }], 时长).onfinish =
      (): void => {
        快照.remove()
        if (this.退场快照 === 快照) this.退场快照 = null
      }
    // 高度跟着平移一起过渡，不突然跳。
    this.双栏.animate(
      [
        { transform: `translateX(${String(位移)}px)`, height: `${String(原高度)}px` },
        { transform: 'translateX(0)', height: `${String(新高度)}px` },
      ],
      时长,
    )
  }

  private 创建快照(): HTMLElement {
    let 快照 = this.双栏.cloneNode(true)
    if (快照 instanceof HTMLElement === false) throw new Error('复制对照画面失败')
    快照.classList.add('is-ghost')
    快照.inert = true
    快照.setAttribute('aria-hidden', 'true')
    this.视口.append(快照)
    this.退场快照 = 快照

    // 复制节点不带滚动位置，照原样补上，否则长文章会先跳回开头。
    let 原列表 = this.双栏.querySelectorAll('.doc-body')
    快照.querySelectorAll('.doc-body').forEach((正文, 序号) => {
      正文.scrollTop = 原列表[序号]?.scrollTop ?? 0
    })
    return 快照
  }

  private 切换看原文(开启: boolean): void {
    if (this.当前序号 === 0 && 开启 === true) return
    if (this.正在看原文 === 开启) return
    this.正在看原文 = 开启
    this.刷新右栏(false)
  }

  private 刷新视图(): void {
    let 左序号 = Math.max(0, this.当前序号 - 1)
    let 左节点 = 取节点(this.对照.节点列表, 左序号)

    this.回初稿按钮.disabled = this.当前序号 === 0
    this.上一步按钮.disabled = this.当前序号 === 0
    this.下一步按钮.disabled = this.当前序号 === this.对照.节点列表.length - 1

    this.节点组列表.forEach((组, 序号) => {
      组.classList.toggle('is-active', 序号 === this.当前序号)
    })

    this.双栏.classList.toggle('is-single', this.当前序号 === 0)
    this.对比原文按钮.hidden = this.当前序号 === 0

    this.左栏标题.textContent = `${左节点.步骤名} · ${String(左节点.分数)} 分`
    this.换层(this.左层列表, 左序号, true)
    this.刷新右栏(true)
  }

  private 刷新右栏(重置滚动: boolean): void {
    let 展示序号 = this.正在看原文 === true ? 0 : this.当前序号
    let 展示节点 = 取节点(this.对照.节点列表, 展示序号)

    this.对比原文按钮.ariaPressed = String(this.正在看原文)
    this.对比原文按钮.textContent = this.正在看原文 === true ? '松开回改写' : '按住看原文'
    this.对比原文按钮.classList.toggle('is-holding', this.正在看原文)
    this.右栏卡片.classList.toggle('is-raw', this.正在看原文)

    this.右栏标题.textContent = this.正在看原文 === true ? `${展示节点.步骤名} · 原文` : `${展示节点.步骤名} · 改写`
    this.右栏元信息.replaceChildren(
      创建元素('span', { className: 'mode-badge', textContent: 展示节点.动作 }),
      创建元素('span', { className: 'step-score', textContent: `${String(展示节点.分数)} 分` }),
    )
    this.换层(this.右层列表, 展示序号, 重置滚动)
  }

  private 换层(层列表: HTMLElement[], 目标序号: number, 重置滚动: boolean): void {
    层列表.forEach((层, 序号) => {
      let 要显示 = 序号 === 目标序号
      let 原本显示 = 层.classList.contains('on')
      层.classList.toggle('on', 要显示)
      // 换到新的一步时从头读起。
      if (重置滚动 === true && 要显示 === true && 原本显示 === false) 层.firstElementChild?.scrollTo({ top: 0 })
    })
  }
}

/** 真实模型演化对比展厅。 */
export class 文本对照组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-works-gallery', this)
  }

  private readonly 介绍 = 创建元素('div')
  private readonly 列表 = 创建元素('div')
  private readonly 模型栏 = 创建元素('div')
  private readonly 步进槽 = 创建元素('div')
  private 面板: HTMLElement | null = null
  private 当前块: 模型演化对照块 | null = null
  private 当前作者标识: string | null = null
  private 上次宽度 = 0

  protected override 当加载时(): void {
    this.获得宿主样式().display = 'block'
    let 首题 = 题目列表[0]
    if (首题 === undefined) throw new Error('至少要有一个题目')

    let 选题目 = 创建元素('fieldset', {
      className: 'pick',
      children: [
        创建元素('legend', { textContent: '选择展示题目' }),
        ...题目列表.map((题目项) =>
          创建元素('label', {
            children: [
              创建元素('input', {
                type: 'radio',
                name: 'say-topic',
                value: 题目项.标识,
                checked: 题目项 === 首题,
                onchange: (): void => this.换题(题目项),
              }),
              创建元素('span', { textContent: 题目项.名称 }),
            ],
          }),
        ),
      ],
    })

    let 面板 = 创建元素('div', {
      className: 'board',
      children: [
        创建元素('div', { className: 'toolbar', children: [选题目, this.模型栏] }),
        创建元素('div', { className: 'brief', children: [this.介绍, this.步进槽] }),
        this.列表,
      ],
    })
    // 点任何一个切换控件时，把整个例子对齐到屏幕顶端，省得自己来回滚。
    面板.addEventListener('click', (事件): void => {
      let 目标 = 事件.target
      if (目标 instanceof Element === false || 目标.closest('.step-btn, .chart-node, .pick input') === null) return
      if (Math.abs(面板.getBoundingClientRect().top) < 8) return
      面板.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    this.面板 = 面板

    this.shadow.append(
      创建元素('style', { textContent: 落地页基础样式 + 作品对比样式 }),
      创建元素('section', {
        className: 'works',
        children: [
          创建元素('h2', { textContent: '看看效果' }),
          创建元素('p', {
            className: 'intro',
            textContent:
              '下面是真实跑出来的多轮改写。点“上一步 / 下一步”或折线图上的圆点，看每一轮用了什么理论、改了哪里。',
          }),
          创建元素('p', { className: 'disclaimer', textContent: '示例均由模型真实运行生成，未做任何人工修改。' }),
          面板,
        ],
      }),
    )
    this.换题(首题)

    // 宽度变了文字会重排，高度变了可用空间会变，两种情况都重新量。
    let 尺寸观察器 = new ResizeObserver((): void => {
      if (面板.clientWidth === this.上次宽度) return
      this.上次宽度 = 面板.clientWidth
      this.调整高度()
    })
    尺寸观察器.observe(面板)
    this.注册观察器(尺寸观察器)
    let 处理尺寸变化 = (): void => this.调整高度()
    window.addEventListener('resize', 处理尺寸变化)
    this.注册清理((): void => window.removeEventListener('resize', 处理尺寸变化))
  }

  private 换题(题目项: 题目): void {
    提示管理器.隐藏()
    let 创建标签行 = (标题: string, 标签列表: string[], 是否反向: boolean): HTMLElement | null => {
      if (标签列表.length === 0) return null
      return 创建元素('div', {
        className: 是否反向 === true ? 'ask-tag-row is-neg' : 'ask-tag-row',
        children: [
          创建元素('span', { className: 'ask-tag-title', textContent: 标题 }),
          创建元素('div', {
            className: 'ask-tag-list',
            children: 标签列表.map((标签) => 创建评价标签词(标签, 是否反向)),
          }),
        ],
      })
    }

    this.介绍.replaceChildren(
      创建元素('div', {
        className: 'ask',
        children: [
          创建元素('blockquote', { textContent: 题目项.提示词 }),
          创建元素('div', {
            className: 'ask-tags',
            children: [创建标签行('正向标签', 题目项.正向标签, false), 创建标签行('反向标签', 题目项.反向标签, true)],
          }),
        ],
      }),
    )
    let 对照块列表 = 题目项.对照列表.map((对照) => ({ 对照, 块: new 模型演化对照块(对照) }))
    this.列表.replaceChildren(...对照块列表.map((项) => 项.块.根))

    let 显示 = (作者标识: string, 选中: 模型演化对照块): void => {
      提示管理器.隐藏()
      this.当前作者标识 = 作者标识
      this.当前块 = 选中
      for (let { 块 } of 对照块列表) 块.根.hidden = 块 !== 选中
      this.步进槽.replaceChildren(选中.步进区)
      this.调整高度()
    }
    let 默认项 = 对照块列表.find((项) => 项.对照.作者标识 === this.当前作者标识) ?? 对照块列表[0]
    this.模型栏.replaceChildren(
      创建元素('fieldset', {
        className: 'pick',
        children: [
          创建元素('legend', { textContent: '选择模型' }),
          ...对照块列表.map(({ 对照, 块 }) =>
            创建元素('label', {
              children: [
                创建元素('input', {
                  type: 'radio',
                  name: 'say-model',
                  checked: 块 === 默认项?.块,
                  onchange: (): void => 显示(对照.作者标识, 块),
                }),
                创建元素('span', {
                  children: [
                    创建元素('span', { textContent: 对照.作者名称 }),
                    创建元素('small', {
                      className: 'score-jump',
                      textContent: `${String(取节点(对照.节点列表, 0).分数)} → ${String(取节点(对照.节点列表, 对照.节点列表.length - 1).分数)}`,
                    }),
                  ],
                }),
              ],
            }),
          ),
        ],
      }),
    )
    if (默认项 !== undefined) 显示(默认项.对照.作者标识, 默认项.块)
  }

  private 调整高度(): void {
    if (this.面板 === null || this.当前块 === null) return
    // 两栏上方占掉的高度：标签行、题干和步进控件。
    let 上方高度 = this.当前块.根.getBoundingClientRect().top - this.面板.getBoundingClientRect().top
    this.当前块.调整高度(上方高度)
  }
}
