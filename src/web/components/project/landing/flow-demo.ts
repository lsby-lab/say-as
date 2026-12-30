import type { 写作流程 } from '../../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 写作流程图组件 } from '../writing-flow-chart'

type 发出事件类型 = {}
type 监听事件类型 = {}

export let 演示要求 = '写一段两个同事商量谁去跟老板提加班费的短剧。'

type 步骤详情 = { 说明: string; 示例: string }

let 步骤详情表: Record<string, 步骤详情> = {
  内容: {
    说明: '先把场景里的客观事实定下来：人物有赵晓和陈默，核心事件是把“找老板提加班费”的差事推给对方，道具是桌上的考勤表。这一步不碰具体措辞。',
    示例: '事件：推诿加班费沟通；道具：考勤表；冲突：两人都不愿出面。',
  },
  叙事: {
    说明: '确定场景从哪里切入、按什么顺序推进，把零散事件排成起承转合的场次结构。',
    示例: '直接从办公室工位交锋切入，省去前情铺垫，最后以强行塞表收尾。',
  },
  话步: {
    说明: '分配整场对话的发言顺序与每轮的目的：谁先发起、谁负责挡回去、谁来收尾，保证对话有推拉感。',
    示例: '赵晓先派活 → 陈默挡回 → 赵晓加码施压 → 陈默找理由推脱 → 赵晓拍板结束。',
  },
  呈现_陈默: {
    说明: '决定陈默的话如何呈现在文本里：用直接引语写出原话，并搭配小动作体现他的犹豫。',
    示例: '采用直接引语，配合“手指在桌沿上蹭了一下”等局促动作。',
  },
  呈现_赵晓: {
    说明: '决定赵晓的话如何呈现：同样采用直接引语，动作幅度更大、更干脆，突出掌控感。',
    示例: '配合“把考勤表往那边推了推”“折了一下塞进手里”等主导型动作。',
  },
  礼貌_陈默: {
    说明: '陈默怕得罪人，说话倾向于维持双方体面。即使拒绝，也不直接说“我不去”，而是把重心放在自己的顾虑上。',
    示例: '“我去说……万一话说重了，把人得罪了呢？”（用顾虑代替直接拒绝）',
  },
  礼貌_赵晓: {
    说明: '赵晓在关系里占主动，省去客套和铺垫，用“为你好”或“你最合适”的框架直接把任务派出去。',
    示例: '“这事儿你去说最合适。我推过去，你接着。”',
  },
  韵律_陈默: {
    说明: '控制陈默台词的节奏、句长和停顿。犹豫时多用省略号和转折短句，说完一句话前先垫几个缓冲词。',
    示例: '“不是，你听我说……这事儿吧，我要是先开口……”',
  },
  韵律_赵晓: {
    说明: '控制赵晓台词的节奏：短促、断句干脆，少用缓冲词，句尾直接落重音，不留讨价还价的余地。',
    示例: '“那就这么定了，你去。”',
  },
  成文: {
    说明: '把前面各步骤确定的事件、话步、礼貌策略与韵律约束汇总，统一渲染为最终的剧本台词与动作描写。',
    示例: '输出首屏展示的完整五轮对话，确保两个人语气分明、动作连贯。',
  },
}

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
  .note { margin-top: 28px; padding: 16px 20px; border-left: 2px solid var(--主色调); background: var(--卡片背景颜色); }
  .note-head { display: flex; align-items: baseline; gap: 10px; }
  .note-type { font-size: 12px; color: var(--提示颜色); }
  .note p { margin-top: 8px; font-size: 15px; line-height: 1.75; color: var(--正文颜色); }
  .note .sample { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--边框颜色); font-family: var(--宋体); font-size: 14px; line-height: 1.7; color: var(--次要文字颜色); }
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
  private 步骤类型 = 创建元素('span', { className: 'note-type' })
  private 步骤用途 = 创建元素('p')
  private 步骤示例 = 创建元素('p', { className: 'sample' })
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
            textContent:
              '接到写作要求后，系统先拆出全局的事件、叙事顺序和话步，再为陈默与赵晓分别生成言语呈现、礼貌和韵律约束，最后合成为正文。',
          }),
          创建元素('div', {
            className: 'note',
            ariaLive: 'polite',
            children: [
              创建元素('div', { className: 'note-head', children: [this.步骤名, this.步骤类型] }),
              this.步骤用途,
              this.步骤示例,
            ],
          }),
        ],
      }),
      创建元素('div', {
        children: [创建元素('p', { className: 'caption', textContent: '示例流程（已精简部分节点）' }), this.流程图],
      }),
    )
  }

  private 显示步骤(名称: string): void {
    let 节点 = 演示流程.节点列表.find((项) => 项.名称 === 名称)
    if (节点 === undefined) throw new Error(`演示流程缺少步骤：${名称}`)
    let 详情 = 步骤详情表[名称]
    if (详情 === undefined) throw new Error(`缺少步骤详情：${名称}`)
    this.步骤名.textContent = 节点.名称
    this.步骤类型.textContent = 节点.类型
    this.步骤用途.textContent = 详情.说明
    this.步骤示例.textContent = `在本例中：${详情.示例}`
  }
}
