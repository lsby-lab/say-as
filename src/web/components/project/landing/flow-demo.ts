import type { 写作流程 } from '../../../../model/writing/writing-task-contract'
import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 写作流程图组件 } from '../writing-flow-chart'

type 发出事件类型 = {}
type 监听事件类型 = {}

let 演示要求 = '写一段两个同事商量谁去跟老板提加班费的短剧。'

let 演示正文 = [
  '赵晓：（把考勤表往陈默那边推了推）这事儿你去说最合适。我推过去，你接着。',
  '赵晓：我是不去的。老板那个心情，你又不是不知道，这两天脸拉得老长。',
  '陈默：（手指在桌沿上蹭了一下）我去说……万一话说重了，把人得罪了呢？',
  '陈默：（把考勤表又推回去）不是，你听我说……这事儿吧，我要是先开口，往后在老板跟前就不好做人了。',
  '赵晓：（把考勤表折了一下，塞进陈默手里）那就这么定了，你去。',
].join('\n')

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

function 创建小标题(文本: string): HTMLElement {
  return 创建元素('div', { textContent: 文本, style: { fontSize: '13px', color: 'var(--次要文字颜色)' } })
}

/** 落地页示例：一句要求、规划出的步骤（有删减）与写出的正文节选。 */
export class 流程演示组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-flow-demo', this)
  }

  protected override 当加载时(): void {
    this.获得宿主样式().display = 'block'
    this.shadow.replaceChildren(
      创建元素('div', {
        style: { display: 'flex', flexWrap: 'wrap', gap: '28px', padding: '28px', alignItems: 'flex-start' },
        children: [
          创建元素('div', {
            style: { flex: '1 1 340px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '12px' },
            children: [
              创建小标题('规划出的步骤（有删减）'),
              new 写作流程图组件({ 流程: 演示流程, 方向: '纵向', 显示说明: true }),
            ],
          }),
          创建元素('div', {
            style: { flex: '1 1 340px', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '12px' },
            children: [
              创建小标题('你的要求'),
              创建元素('div', { textContent: 演示要求, style: { fontSize: '16px', fontWeight: '600' } }),
              创建小标题('写出的正文（节选）'),
              创建元素('div', {
                textContent: 演示正文,
                style: { whiteSpace: 'pre-wrap', fontSize: '15px', lineHeight: '1.9' },
              }),
            ],
          }),
        ],
      }),
    )
  }
}
