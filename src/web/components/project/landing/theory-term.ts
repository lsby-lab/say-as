import { 全部评价标签 } from '../../../../model/writing/auto-evolution/evaluation-tags'
import { 提示管理器 } from '../../../global/manager/hint-manager'
import { 创建元素 } from '../../../global/tools/create-element'
import { type 方面, 获得方面介绍, 获得理论介绍, 获得理论做法 } from './theory-term-data'

function 创建小字(文字: string): HTMLElement {
  return 创建元素('div', { textContent: 文字, style: { fontSize: '13px', color: 'var(--落地-次要文字)' } })
}

/** 上半说这个词是什么，下半说它在这里怎么搭配。 */
function 创建解释(名称: string, 旁注: string | null, 意思: string, 搭配说明: HTMLElement[]): HTMLElement {
  let 标题 = 创建元素('div', {
    style: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '10px' },
    children: [
      创建元素('b', { textContent: 名称, style: { fontSize: '17px' } }),
      旁注 === null ? null : 创建小字(旁注),
    ],
  })
  return 创建元素('div', {
    style: { width: '280px', maxWidth: '100%', font: '400 15px/1.6 var(--落地-正文字体)' },
    children: [
      标题,
      创建元素('div', { textContent: 意思, style: { marginTop: '4px' } }),
      搭配说明.length === 0
        ? null
        : 创建元素('div', {
            style: { marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--落地-线条)' },
            children: 搭配说明,
          }),
    ],
  })
}

/** 带解释的词；鼠标放上去、键盘选中或手指点按时弹出。 */
function 创建带解释的词(文字: string, 创建内容: () => HTMLElement, 类名 = 'term'): HTMLElement {
  let 显示 = (): void => 提示管理器.显示({ 内容: 创建内容() }, 词)
  let 隐藏 = (): void => 提示管理器.隐藏()
  let 词: HTMLElement = 创建元素('button', {
    type: 'button',
    className: 类名,
    textContent: 文字,
    onmouseenter: 显示,
    onmouseleave: 隐藏,
    onfocus: 显示,
    onblur: 隐藏,
    onclick: 显示,
    onkeydown: (事件): void => {
      if (事件.key === 'Escape') 隐藏()
    },
  })
  return 词
}

function 创建方面词(方面名: 方面, 当前理论: string): HTMLElement {
  let 创建内容 = (): HTMLElement => {
    let { 说明, 做法表 } = 获得方面介绍(方面名)
    return 创建解释(方面名, null, 说明, [
      创建小字('可选理论'),
      创建元素('div', {
        style: { display: 'flex', flexWrap: 'wrap', columnGap: '14px' },
        children: Object.keys(做法表).map((理论) =>
          创建元素('span', {
            textContent: 理论,
            style:
              理论 === 当前理论
                ? { fontWeight: '700', borderBottom: '2px solid var(--落地-红膜)' }
                : { borderBottom: '2px solid transparent' },
          }),
        ),
      }),
    ])
  }
  return 创建带解释的词(方面名, 创建内容)
}

function 创建理论词(方面名: 方面, 理论: string): HTMLElement {
  return 创建带解释的词(理论, () => {
    let { 谁, 意思 } = 获得理论介绍(理论)
    return 创建解释(理论, 谁, 意思, [
      创建小字(`用在“${方面名}”上`),
      创建元素('div', { textContent: 获得理论做法(方面名, 理论) }),
    ])
  })
}

/** 独立理论词：用于演化步骤里展示当前调用的语言学理论。 */
export function 创建单理论词(理论: string, 用法说明?: string): HTMLElement {
  return 创建带解释的词(理论, () => {
    let { 谁, 意思 } = 获得理论介绍(理论)
    return 创建解释(
      理论,
      谁,
      意思,
      用法说明 === undefined ? [] : [创建小字('本轮作用'), 创建元素('div', { textContent: 用法说明 })],
    )
  })
}

/** 评价标签词：鼠标放上去展示该正向或反向评价标签的具体说明。 */
export function 创建评价标签词(标签名: string, 是否反向: boolean): HTMLElement {
  let 标签查找表 = new Map(全部评价标签.map((项) => [项.名称, 项]))
  return 创建带解释的词(
    标签名,
    () => {
      let 定义 = 标签查找表.get(标签名)
      let 说明 = 定义 === undefined ? '按该评价标准对文本进行打分约束。' : 定义.说明
      return 创建解释(标签名, 是否反向 === true ? '反向扣分标准' : '正向评分标准', 说明, [])
    },
    'ask-tag',
  )
}

/** 一项搭配：上面是方面，下面是管它的理论。 */
export function 创建搭配项(方面名: 方面, 理论: string): HTMLElement {
  let 理论词 = 创建理论词(方面名, 理论)
  return 创建元素('div', {
    children: [创建元素('dt', { children: 创建方面词(方面名, 理论) }), 创建元素('dd', { children: 理论词 })],
  })
}
