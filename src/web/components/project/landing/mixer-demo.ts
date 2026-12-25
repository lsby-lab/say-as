import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 演示要求 } from './flow-demo'
import { 落地页基础样式 } from './landing-style'
import { 调音台样式 } from './mixer-demo-style'

type 发出事件类型 = {}
type 监听事件类型 = {}

type 滑杆名称 = '语域' | '礼貌策略' | '评价策略'
/** 标注说明这一句相对原稿换了什么说法，原稿的台词没有标注。 */
type 台词 = { 动作: string; 话: string; 标注: string | null }
type 档位 = { 名称: string; 台词列表: 台词[] }
type 滑杆 = {
  名称: 滑杆名称
  档位列表: [档位, 档位, 档位]
  序号: number
  输入: HTMLInputElement
  填充: HTMLElement
  读数: HTMLElement
}
type 台词行 = { 说话人: string; 滑杆: 滑杆名称 | null; 序号: number }

/** 三根滑杆都在中间一档时，就是 Say As 写出的原稿。 */
let 原稿序号 = 1
let 改动说明 = '有标注的句子换了说法，其余和原稿一样。'
let 原稿说明 = '陈默怕得罪人，说话绕着走；赵晓不客气，直接推给对方。'
let 收尾台词: 台词 = { 动作: '（把考勤表折了一下，塞进陈默手里）', 话: '那就这么定了，你去。', 标注: null }

let 行列表: 台词行[] = [
  { 说话人: '赵晓', 滑杆: '礼貌策略', 序号: 0 },
  { 说话人: '赵晓', 滑杆: '评价策略', 序号: 0 },
  { 说话人: '陈默', 滑杆: '礼貌策略', 序号: 1 },
  { 说话人: '陈默', 滑杆: '语域', 序号: 0 },
  { 说话人: '赵晓', 滑杆: null, 序号: 0 },
]

let 档位表: Record<滑杆名称, [档位, 档位, 档位]> = {
  语域: [
    {
      名称: '正式',
      台词列表: [
        {
          动作: '（将考勤表推回赵晓面前）',
          话: '此事若由我先开口，往后在老板面前恐怕多有不便。',
          标注: '句子更长，改用书面词',
        },
      ],
    },
    {
      名称: '日常',
      台词列表: [
        {
          动作: '（把考勤表又推回去）',
          话: '不是，你听我说……这事儿吧，我要是先开口，往后在老板跟前就不好做人了。',
          标注: null,
        },
      ],
    },
    {
      名称: '随性',
      台词列表: [
        { 动作: '（把表往回一推）', 话: '哎，我要是先张口，往后在老板跟前咋做人啊。', 标注: '句子压短，用词更随便' },
      ],
    },
  ],
  礼貌策略: [
    {
      名称: '直说',
      台词列表: [
        { 动作: '（把考勤表往陈默那边一推）', 话: '这事儿你去说。', 标注: '直接派活，不给理由' },
        { 动作: '（手都没伸）', 话: '我不去。这话谁说谁得罪人。', 标注: '直接拒绝' },
      ],
    },
    {
      名称: '委婉',
      台词列表: [
        { 动作: '（把考勤表往陈默那边推了推）', 话: '这事儿你去说最合适。我推过去，你接着。', 标注: null },
        { 动作: '（手指在桌沿上蹭了一下）', 话: '我去说……万一话说重了，把人得罪了呢？', 标注: null },
      ],
    },
    {
      名称: '绕着说',
      台词列表: [
        {
          动作: '（把考勤表搁在陈默手边）',
          话: '说起来，你跟老板那头熟一些吧？这表先放你这儿，我手头实在压着活儿。',
          标注: '不提要求，先试探',
        },
        {
          动作: '（手指在桌沿上蹭了半天）',
          话: '我也不是不想去，就是我这嘴笨，万一哪句说岔了，反倒把事儿弄僵了，你说是不是……',
          标注: '铺垫一大段，没说不去',
        },
      ],
    },
  ],
  评价策略: [
    { 名称: '轻', 台词列表: [{ 动作: '', 话: '我是不去的。老板这两天心情一般。', 标注: '对老板一笔带过' }] },
    {
      名称: '适中',
      台词列表: [{ 动作: '', 话: '我是不去的。老板那个心情，你又不是不知道，这两天脸拉得老长。', 标注: null }],
    },
    {
      名称: '重',
      台词列表: [
        { 动作: '', 话: '我是不去的。老板这两天脸黑得能滴出水来，谁进去谁挨骂。', 标注: '用词更狠，连后果也说了' },
      ],
    },
  ],
}

function 取项<类型>(列表: 类型[], 序号: number): 类型 {
  let 项 = 列表[序号]
  if (项 === undefined) throw new Error(`缺少第 ${String(序号)} 项`)
  return 项
}

/** 首屏演示：拨动滑杆，看同一段对话换几种说法。 */
export class 调音台组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-mixer', this)
  }

  private 滑杆表: Record<滑杆名称, 滑杆> = {
    语域: this.创建滑杆('语域'),
    礼貌策略: this.创建滑杆('礼貌策略'),
    评价策略: this.创建滑杆('评价策略'),
  }
  private 说明 = 创建元素('p', { className: 'why', ariaLive: 'polite' })
  private 台词区 = 创建元素('div')
  private 复原按钮 = 创建元素('button', { type: 'button', textContent: '回到原稿', onclick: (): void => this.复原() })

  protected override 当加载时(): void {
    this.shadow.append(
      创建元素('style', { textContent: 落地页基础样式 + 调音台样式 }),
      创建元素('div', {
        className: 'panel script',
        children: [创建元素('span', { className: 'label', textContent: '成稿节选' }), this.说明, this.台词区],
      }),
      创建元素('div', {
        className: 'panel controls',
        children: [
          创建元素('span', { className: 'label', textContent: '要求' }),
          创建元素('p', { className: 'request', textContent: 演示要求 }),
          创建元素('div', {
            className: 'faders',
            children: Object.values(this.滑杆表).map((滑杆) => this.创建滑杆栏(滑杆)),
          }),
          创建元素('div', {
            className: 'foot',
            children: [
              创建元素('p', { textContent: '改动后的台词是预先写好的示例。实际使用时，直接用文字提要求。' }),
              this.复原按钮,
            ],
          }),
        ],
      }),
    )
    this.更新()
  }

  private 创建滑杆(名称: 滑杆名称): 滑杆 {
    let 输入 = 创建元素('input', {
      type: 'range',
      min: '0',
      max: '2',
      step: '1',
      value: String(原稿序号),
      ariaLabel: 名称,
    })
    输入.oninput = (): void => {
      let 滑杆 = this.滑杆表[名称]
      let 序号 = 输入.valueAsNumber
      if (滑杆.序号 === 序号) return
      滑杆.序号 = 序号
      this.更新()
    }
    return {
      名称,
      档位列表: 档位表[名称],
      序号: 原稿序号,
      输入,
      填充: 创建元素('div', { className: 'fill' }),
      读数: 创建元素('span', { className: 'fader-value' }),
    }
  }

  private 创建滑杆栏(滑杆: 滑杆): HTMLElement {
    return 创建元素('div', {
      className: 'fader',
      children: [
        创建元素('span', { className: 'fader-name', textContent: 滑杆.名称 }),
        创建元素('div', {
          className: 'rail',
          children: [创建元素('div', { className: 'track', children: 滑杆.填充 }), 滑杆.输入],
        }),
        滑杆.读数,
      ],
    })
  }

  private 复原(): void {
    for (let 滑杆 of Object.values(this.滑杆表)) {
      滑杆.序号 = 原稿序号
      滑杆.输入.value = String(原稿序号)
    }
    this.更新()
  }

  private 更新(): void {
    let 滑杆列表 = Object.values(this.滑杆表)
    for (let 滑杆 of 滑杆列表) {
      let 档 = 取项(滑杆.档位列表, 滑杆.序号)
      滑杆.填充.style.setProperty('--位置', `${String((滑杆.序号 / (滑杆.档位列表.length - 1)) * 100)}%`)
      滑杆.读数.textContent = 档.名称
      滑杆.输入.ariaValueText = 档.名称
    }
    let 是原稿 = 滑杆列表.every((滑杆) => 滑杆.序号 === 原稿序号)
    this.说明.textContent = 是原稿 ? 原稿说明 : 改动说明
    this.复原按钮.disabled = 是原稿
    this.台词区.replaceChildren(...行列表.map((行) => this.创建台词行(行)))
  }

  private 创建台词行(行: 台词行): HTMLElement {
    let 滑杆 = 行.滑杆 === null ? null : this.滑杆表[行.滑杆]
    let 台词 = 滑杆 === null ? 收尾台词 : 取项(取项(滑杆.档位列表, 滑杆.序号).台词列表, 行.序号)
    let 标注 =
      滑杆 === null || 台词.标注 === null
        ? null
        : 创建元素('span', { className: 'tag', textContent: `${滑杆.名称}：${台词.标注}` })
    let 元素 = 创建元素('p', {
      className: 'line',
      children: [
        标注,
        创建元素('span', { className: 'who', textContent: 行.说话人 }),
        创建元素('span', {
          className: 'say',
          children: [创建元素('span', { className: 'act', textContent: 台词.动作 }), 台词.话],
        }),
      ],
    })
    元素.dataset['changed'] = String(标注 !== null)
    return 元素
  }
}
