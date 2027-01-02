import { 组件基类 } from '../../../base/base'
import { 提示管理器 } from '../../../global/manager/hint-manager'
import { 创建元素 } from '../../../global/tools/create-element'
import { 落地页基础样式 } from './landing-style'
import { 滚入显现 } from './reveal'
import { 创建搭配项 } from './theory-term'
import { 方面列表 } from './theory-term-data'
import { type 作者, 作者列表, type 理论版, 获得对照, type 题目, 题目列表 } from './works-data'
import { 作品对比样式 } from './works-gallery-style'

type 发出事件类型 = {}
type 监听事件类型 = {}

function 创建稿件卡片(段落列表: string[], 落款: string, 是否理论版: boolean): HTMLElement {
  return 创建元素('article', {
    className: 是否理论版 === true ? 'doc-card is-theory' : 'doc-card',
    children: [
      创建元素('div', {
        className: 'doc-body',
        children: 段落列表.map((段落) => 创建元素('p', { textContent: 段落 })),
      }),
      创建元素('p', { className: 'doc-note', textContent: 落款 }),
    ],
  })
}

function 创建想法面板(版: 理论版): HTMLElement {
  let { 搭配, 构思 } = 版
  return 创建元素('div', {
    className: 'ideas',
    children: [
      创建元素('section', {
        children: [
          创建元素('h4', { textContent: '切入角度，几个里抽一个' }),
          创建元素('p', { className: 'by', textContent: `${搭配.领头}先问自己一个问题，再定下几种切入角度` }),
          创建元素('p', { className: 'question', textContent: 构思.领头问题 }),
          创建元素('ol', {
            className: 'draw',
            children: 构思.切入候选.map((候选, 序号) =>
              创建元素('li', {
                className: 序号 === 构思.抽中索引 ? 'hit' : '',
                children: [
                  创建元素('span', { className: 'number', textContent: String(序号 + 1) }),
                  创建元素('span', { textContent: 候选 }),
                  序号 === 构思.抽中索引 ? 创建元素('b', { textContent: '抽中' }) : null,
                ],
              }),
            ),
          }),
        ],
      }),
      创建元素('section', {
        children: [
          创建元素('h4', { textContent: '句式与分寸定调' }),
          创建元素('p', {
            className: 'by',
            textContent: `${搭配.句式节奏}管节奏，${搭配.叙述距离}管距离，${搭配.评价尺度}管分寸`,
          }),
          创建元素('p', { className: 'question', textContent: 构思.定调说明 }),
        ],
      }),
    ],
  })
}

/** 一题里某个模型的作品：左边是直接生成的，右边可以换不同理论写的。 */
class 前后对照 {
  public 根 = 创建元素('section', { className: 'pair' })
  private 版卡片列表: { 版: 理论版; 卡片: HTMLElement }[]
  private 当前版: 理论版
  private 搭配表 = 创建元素('dl', { className: 'mix' })
  private 想法按钮 = 创建元素('button', {
    type: 'button',
    className: 'show',
    textContent: '怎么构思出来的',
    ariaExpanded: 'false',
    onclick: (): void => {
      let 下一步展开 = this.已展开() === false
      this.想法按钮.ariaExpanded = String(下一步展开)
      this.刷新想法(下一步展开)
    },
  })
  private 想法区 = 创建元素('div', { ariaLive: 'polite' })

  public constructor(题目项: 题目, 作者项: 作者) {
    let 对照 = 获得对照(题目项.标识, 作者项.标识)
    let 首版 = 对照.理论版列表[0]
    if (首版 === undefined) throw new Error(`缺少作品：${题目项.标识}-${作者项.标识}`)
    this.当前版 = 首版
    this.版卡片列表 = 对照.理论版列表.map((版) => ({ 版, 卡片: 创建稿件卡片(版.正文段落, 版.落款, true) }))

    let 组名 = `theory-${题目项.标识}-${作者项.标识}`
    this.根.append(
      创建元素('h3', { textContent: 作者项.名称 }),
      创建元素('div', {
        className: 'sides',
        children: [
          创建元素('div', {
            children: [
              创建元素('p', { className: 'bar', textContent: '直接生成' }),
              创建元素('div', { className: 'stage', children: 创建稿件卡片(对照.原版段落, 对照.原版落款, false) }),
            ],
          }),
          创建元素('div', {
            children: [
              创建元素('fieldset', {
                className: 'bar',
                children: [
                  创建元素('legend', { textContent: '换一份理论领头' }),
                  创建元素('span', { textContent: '用 Say As，领头的是' }),
                  ...对照.理论版列表.map((版) =>
                    创建元素('label', {
                      children: [
                        创建元素('input', {
                          type: 'radio',
                          name: 组名,
                          value: 版.标识,
                          checked: 版 === 首版,
                          onchange: (): void => this.换版(版),
                        }),
                        创建元素('span', { textContent: 版.搭配.领头 }),
                      ],
                    }),
                  ),
                ],
              }),
              创建元素('div', { className: 'stage', children: this.版卡片列表.map((项) => 项.卡片) }),
              this.搭配表,
              this.想法按钮,
            ],
          }),
        ],
      }),
      this.想法区,
    )
    this.标出当前版()
  }

  private 标出当前版(): void {
    for (let { 版, 卡片 } of this.版卡片列表) {
      let 选中 = 版 === this.当前版
      卡片.classList.toggle('on', 选中)
      卡片.classList.toggle('off', 选中 === false)
      卡片.inert = 选中 === false
    }
    this.搭配表.replaceChildren(...方面列表.map((方面名) => 创建搭配项(方面名, this.当前版.搭配[方面名])))
  }

  private 换版(版: 理论版): void {
    this.当前版 = 版
    this.标出当前版()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches === false) {
      this.版卡片列表
        .find((项) => 项.版 === 版)
        ?.卡片.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
          duration: 500,
          easing: 'cubic-bezier(.3,0,.1,1)',
        })
    }
    this.刷新想法(false)
  }

  private 已展开(): boolean {
    return this.想法按钮.ariaExpanded === 'true'
  }

  private 刷新想法(滚过去: boolean): void {
    if (this.已展开() === false) {
      this.想法区.replaceChildren()
      return
    }
    let 面板 = 创建想法面板(this.当前版)
    this.想法区.replaceChildren(面板)
    if (滚过去 === true) 面板.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}

/** 同一件事，模型直接写出的样子，和它们请不同语言学理论定调后写出的千人千面。 */
export class 文本对照组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-works-gallery', this)
  }

  private 介绍 = 创建元素('div')
  private 列表 = 创建元素('div')
  private 停止显现: () => void = (): void => {}

  protected override 当加载时(): void {
    this.获得宿主样式().display = 'block'
    let 首题 = 题目列表[0]
    if (首题 === undefined) throw new Error('至少要有一个题目')

    let 选题目 = 创建元素('fieldset', {
      className: 'pick',
      children: [
        创建元素('legend', { textContent: '换个说话场景' }),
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

    let 顶部 = 创建元素('div', { className: 'sticky-head', children: [选题目, this.介绍] })
    this.shadow.append(
      创建元素('style', { textContent: 落地页基础样式 + 作品对比样式 }),
      创建元素('section', {
        className: 'works',
        children: [
          创建元素('h2', { textContent: '同一件事，换份理论就换副腔调' }),
          创建元素('p', {
            className: 'intro',
            textContent:
              '下面是几个日常写作题目。左边是模型直接写出来的样子，右边是先请不同语言学理论定调后的结果——同样的需求，不同的理论搭配，说出来的话千人千面。',
          }),
          顶部,
          this.列表,
        ],
      }),
    )
    this.换题(首题)
    this.注册清理((): void => this.停止显现())
  }

  private 换题(题目项: 题目): void {
    提示管理器.隐藏()
    this.介绍.replaceChildren(
      创建元素('div', { className: 'ask', children: 创建元素('blockquote', { textContent: 题目项.提示词 }) }),
    )
    let 对照列表 = 作者列表.map((作者项) => new 前后对照(题目项, 作者项).根)
    this.停止显现()
    this.列表.replaceChildren(...对照列表)
    this.停止显现 = 滚入显现(对照列表)
  }
}
