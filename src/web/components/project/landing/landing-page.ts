import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 应用项栏组件 } from '../general/app-header'
import { 流程演示组件 } from './flow-demo'
import { 创建落地页页脚 } from './landing-footer'
import { 落地页基础样式, 落地页样式, 落地页配色 } from './landing-style'
import { 调音台组件 } from './mixer-demo'
import { 创建步骤清单 } from './step-list'

type 发出事件类型 = {}
type 监听事件类型 = {}

let 用法列表: { 标题: string; 说明: string }[] = [
  { 标题: '新写、改稿、仿写、续写', 说明: '都是直接说要求，也可以就一篇稿件提问。' },
  { 标题: '按要求安排步骤', 说明: '小改动可能只有一两步，对话和小说片段会细分到每个人物。' },
  { 标题: '过程看得见', 说明: '工作台里能实时看到流程图、进度、每一步的问答和成稿。' },
  { 标题: '写完接着改', 说明: '例如“房东那句换个话题，其他别动”。' },
  { 标题: '拿不准会先问你', 说明: '要求里没说清楚的地方，智能体会先来问。' },
]

let 接入步骤列表: { 标题: string; 说明: string }[] = [
  { 标题: '打开工作台', 说明: '在浏览器里打开就能用' },
  { 标题: '生成 MCP 配置', 说明: '在工作台里生成并复制' },
  { 标题: '贴进你的智能体', 说明: '需要支持 MCP 的客户端' },
  { 标题: '说写作要求', 说明: '照平时那样说就行' },
]

function 创建进入按钮(): HTMLElement {
  return 创建元素('a', { className: 'go', href: './main.html', textContent: '进入工作台' })
}

function 创建版块(类名: string, 子元素: HTMLElement[]): HTMLElement {
  return 创建元素('section', { className: 类名, children: 创建元素('div', { className: 'wrap', children: 子元素 }) })
}

export class 落地页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-page', this)
  }

  private 示例区 = 创建版块('example', [new 流程演示组件()])
  private 步骤区 = 创建版块('steps', [
    创建元素('h2', { textContent: '写作拆成这些步骤' }),
    创建元素('p', { className: 'body', textContent: '每次用哪些、按什么顺序，由 AI 根据你的要求决定。' }),
    创建步骤清单(),
  ])

  protected override 当加载时(): void {
    this.shadow.append(
      创建元素('style', { textContent: 落地页配色 + 落地页基础样式 + 落地页样式 }),
      new 应用项栏组件({ 最大宽度: '1180px', 导航内容: this.创建导航(), 显示工作室标志: true }),
      创建元素('main', {
        children: [
          this.创建首屏(),
          创建版块('problem', [
            创建元素('div', {
              className: 'split',
              children: [
                创建元素('h2', { textContent: '读到第三段，就知道下一句长什么样' }),
                创建元素('p', {
                  className: 'body',
                  textContent:
                    'AI 写的东西读多了让人疲惫，因为千万人共用着同一种默认性格与语调。Say As 用形式语义学和语用学，让不同的人说出不一样的话。',
                }),
              ],
            }),
          ]),
          this.示例区,
          this.步骤区,
          创建版块('start', [
            创建元素('div', {
              className: 'split',
              children: [
                创建元素('h2', { textContent: '直接说要求就行' }),
                创建元素('ul', {
                  className: 'rows',
                  children: 用法列表.map((用法) =>
                    创建元素('li', {
                      children: [创建元素('h3', { textContent: 用法.标题 }), 创建元素('p', { textContent: 用法.说明 })],
                    }),
                  ),
                }),
              ],
            }),
          ]),
          创建版块('start', [
            创建元素('h2', { textContent: '接上你自己的智能体' }),
            创建元素('p', { className: 'body', textContent: '不需要另外配置模型。' }),
            创建元素('ol', {
              className: 'how',
              children: 接入步骤列表.map((步骤, 序号) =>
                创建元素('li', {
                  children: [
                    创建元素('span', { textContent: String(序号 + 1) }),
                    创建元素('h3', { textContent: 步骤.标题 }),
                    创建元素('p', { textContent: 步骤.说明 }),
                  ],
                }),
              ),
            }),
            创建进入按钮(),
          ]),
        ],
      }),
      创建落地页页脚(),
    )
  }

  private 创建导航(): HTMLElement {
    return 创建元素('nav', {
      children: [
        创建元素('button', {
          type: 'button',
          textContent: '示例',
          onclick: (): void => this.示例区.scrollIntoView({ behavior: 'smooth' }),
        }),
        创建元素('button', {
          type: 'button',
          textContent: '步骤',
          onclick: (): void => this.步骤区.scrollIntoView({ behavior: 'smooth' }),
        }),
        创建元素('a', { href: './main.html', textContent: '进入工作台' }),
      ],
    })
  }

  private 创建首屏(): HTMLElement {
    return 创建版块('hero', [
      创建元素('div', {
        className: 'hero-text',
        children: [
          创建元素('h1', { children: ['同一个场景，', 创建元素('br'), '你想让谁来说'] }),
          创建元素('div', {
            children: [
              创建元素('p', {
                className: 'body',
                textContent:
                  'Say As 是给 AI 智能体用的写作工具。它把写作拆成多个步骤，先定下每个人怎么说话，再写成正文。',
              }),
              创建进入按钮(),
            ],
          }),
        ],
      }),
      new 调音台组件(),
    ])
  }
}
