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
  { 标题: '新写、改稿、仿写、续写', 说明: '支持多种写作任务，也可以针对已有稿件提问。' },
  { 标题: '按任务动态编排步骤', 说明: '小幅修改可能只执行一两步；对话与小说片段会细分到每个角色。' },
  { 标题: '实时查看执行过程', 说明: '在工作台里可查看流程图、当前进度、各步骤问答与成稿。' },
  { 标题: '局部修改', 说明: '例如指定“房东那句换个话题，其余不变”。' },
  { 标题: '需求澄清', 说明: '需求存在歧义时，智能体会先向你确认细节。' },
]

let 接入步骤列表: { 标题: string; 说明: string }[] = [
  { 标题: '打开工作台', 说明: '在浏览器中打开即可使用' },
  { 标题: '生成 MCP 配置', 说明: '在工作台内生成并复制配置' },
  { 标题: '添加到 MCP 客户端', 说明: '粘贴到支持 MCP 的智能体配置中' },
  { 标题: '下达写作任务', 说明: '用自然语言提出写作要求即可' },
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
                创建元素('h2', { textContent: '告别千篇一律的默认 AI 腔' }),
                创建元素('p', {
                  className: 'body',
                  textContent:
                    '常规大模型写作容易趋同于同一种默认语调。Say As 基于形式语义学与语用学，将人物关系、交际意图与措辞拆解为独立步骤，再合成为正文。',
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
                创建元素('h2', { textContent: '使用方式' }),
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
            创建元素('h2', { textContent: '接入你的智能体' }),
            创建元素('p', { className: 'body', textContent: '直接复用客户端自身的模型，无需额外配置 API。' }),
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
