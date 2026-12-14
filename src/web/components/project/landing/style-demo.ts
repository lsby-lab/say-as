import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'

type 演示角色项 = {
  标识: string
  名称: string
  标签: string
  透镜摘要: string
  参考例句: string[]
  用户提问: string
  普通回复: string
  注入后回复: string
}

let 演示角色列表: 演示角色项[] = [
  {
    标识: 'luxun',
    名称: '鲁迅',
    标签: '冷峻讽刺 · 短促有力',
    透镜摘要: '主导特质：冷峻、反讽、克制；句式节奏：长短交错，擅用破折号与反问',
    参考例句: [
      '夜色是极黑的，然而那屏幕的微光，却偏要照出几张不肯睡去的脸来。',
      '世上本没有绝对的死线，改的需求多了，也便成了熬夜的理由。',
    ],
    用户提问: '帮我提醒他今天早点睡，别再熬夜改代码了。',
    普通回复: '请注意休息，熬夜写代码对身体不好，建议您早点睡觉，明天再继续工作。',
    注入后回复:
      '我横竖睡不着，仔细看了半夜，才从屏幕的微光里看出字来——满屏都写着两个字：早睡。代码是写不完的，铁打的身子也经不起这般消耗，还是趁早熄了灯罢。',
  },
  {
    标识: 'tsundere',
    名称: '毒舌小学生',
    标签: '嘴硬心软 · 俏皮吐槽',
    透镜摘要: '主导特质：傲娇、挑衅、实则关切；互动姿态：先贬后关照，高频口癖点缀',
    参考例句: [
      '不会吧不会吧？这么简单的逻辑也要改到半夜，菜鸟大哥哥？',
      '哼，我才不是担心你呢，只是怕你明天顶着黑眼圈连键盘都敲不明白！',
    ],
    用户提问: '帮我提醒他今天早点睡，别再熬夜改代码了。',
    普通回复: '已经很晚了，为了您的身体健康，请停止加班并尽快休息。',
    注入后回复:
      '不会吧不会吧，怎么这个点了还在对着编译器发呆呀？就这点 Bug 还要熬夜死磕，明天变熊猫眼可别找我哭哦～快去睡觉啦，我可不是在关心你！',
  },
  {
    标识: 'architect',
    名称: '理性架构师',
    标签: '克制精准 · 工程隐喻',
    透镜摘要: '主导特质：冷静、结构化；表达动机：用系统容量与技术债隐喻替代情绪劝说',
    参考例句: [
      '没有可观测性的优化只是盲人摸象，先建立基线，再谈重构。',
      '短期透支的精力本质上是一种高息技术债，最终会在生产环境里加倍偿还。',
    ],
    用户提问: '帮我提醒他今天早点睡，别再熬夜改代码了。',
    普通回复: '现在时间已经很晚了，请合理安排作息，早点休息保证睡眠。',
    注入后回复:
      '当前人体算力已接近阈值，继续在高疲劳状态下提交代码，引入回归缺陷的概率会呈指数级上升。建议立即挂起当前任务，执行睡眠恢复流程，明天再做增量迭代。',
  },
]

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 文风演示组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-style-demo', this)
  }

  private 当前标识: string = 演示角色列表[0]?.标识 ?? 'luxun'
  private 按钮容器: HTMLDivElement = 创建元素('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } })
  private 内容容器: HTMLDivElement = 创建元素('div', {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: '20px',
      flex: '1',
      minHeight: '0',
    },
  })

  protected override 当加载时(): void {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'flex'
    宿主样式.flexDirection = 'column'
    宿主样式.width = '100%'
    宿主样式.height = '100%'
    宿主样式.boxSizing = 'border-box'
    宿主样式.padding = '28px'
    宿主样式.gap = '20px'
    宿主样式.backgroundColor = 'var(--卡片背景颜色)'

    let 顶栏 = 创建元素('div', {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        paddingBottom: '16px',
        borderBottom: '1px solid var(--边框颜色)',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: '4px' },
          children: [
            创建元素('span', {
              textContent: '交互预览 · 同一提示词下的实时文风切换',
              style: { fontSize: '15px', fontWeight: '700', color: 'var(--文字颜色)' },
            }),
            创建元素('span', {
              textContent: '点击下方角色标签，对比接入 Say As MCP 前后的表达差异',
              style: { fontSize: '13px', color: 'var(--次要文字颜色)' },
            }),
          ],
        }),
        this.按钮容器,
      ],
    })

    this.shadow.replaceChildren(顶栏, this.内容容器)
    this.渲染()
  }

  private 渲染(): void {
    let 当前角色 = 演示角色列表.find((项): boolean => 项.标识 === this.当前标识) ?? 演示角色列表[0]
    if (当前角色 === undefined) return

    let 按钮列表 = 演示角色列表.map((项): HTMLButtonElement => {
      let 选中 = 项.标识 === 当前角色.标识
      let 按钮 = 创建元素('button', {
        type: 'button',
        textContent: 项.名称,
        style: {
          padding: '7px 16px',
          borderRadius: '999px',
          border: 选中 ? '1px solid var(--主色调)' : '1px solid var(--边框颜色)',
          backgroundColor: 选中 ? 'var(--主色调)' : 'var(--次要背景颜色)',
          color: 选中 ? 'white' : 'var(--文字颜色)',
          fontSize: '13px',
          fontWeight: '600',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        },
      })
      按钮.onclick = (): void => {
        this.当前标识 = 项.标识
        this.渲染()
      }
      return 按钮
    })
    this.按钮容器.replaceChildren(...按钮列表)

    let 左侧卡片 = 创建元素('div', {
      style: {
        padding: '20px',
        borderRadius: '16px',
        border: '1px solid var(--边框颜色)',
        backgroundColor: 'var(--面板背景颜色)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' },
          children: [
            创建元素('span', {
              textContent: `角色语料库：${当前角色.名称}`,
              style: { fontSize: '15px', fontWeight: '700' },
            }),
            创建元素('span', {
              textContent: 当前角色.标签,
              style: {
                fontSize: '12px',
                padding: '2px 10px',
                borderRadius: '999px',
                backgroundColor: 'rgba(var(--主色调-rgb), 0.12)',
                color: 'var(--主色调)',
                fontWeight: '600',
              },
            }),
          ],
        }),
        创建元素('div', {
          style: {
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor: 'var(--卡片背景颜色)',
            border: '1px solid var(--边框颜色)',
            fontSize: '13px',
            lineHeight: '1.6',
            color: 'var(--次要文字颜色)',
          },
          textContent: `心理学文风透镜：${当前角色.透镜摘要}`,
        }),
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: '8px' },
          children: [
            创建元素('span', {
              textContent: '示例池抽样片段',
              style: { fontSize: '12px', fontWeight: '600', color: 'var(--次要文字颜色)' },
            }),
            ...当前角色.参考例句.map(
              (句): HTMLDivElement =>
                创建元素('div', {
                  textContent: `「${句}」`,
                  style: {
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--卡片背景颜色)',
                    borderLeft: '3px solid var(--主色调)',
                    fontSize: '13px',
                    lineHeight: '1.6',
                  },
                }),
            ),
          ],
        }),
      ],
    })

    let 右侧卡片 = 创建元素('div', {
      style: {
        padding: '20px',
        borderRadius: '16px',
        border: '1px solid var(--边框颜色)',
        backgroundColor: 'var(--面板背景颜色)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      },
      children: [
        创建元素('div', {
          style: {
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: 'var(--卡片背景颜色)',
            border: '1px solid var(--边框颜色)',
            fontSize: '13px',
          },
          children: [
            创建元素('span', { textContent: '用户提问：', style: { fontWeight: '600', color: 'var(--次要文字颜色)' } }),
            创建元素('span', { textContent: 当前角色.用户提问 }),
          ],
        }),
        创建元素('div', {
          style: {
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1px dashed var(--边框颜色)',
            opacity: '0.78',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          },
          children: [
            创建元素('span', {
              textContent: '普通 AI（未注入文风）',
              style: { fontSize: '12px', fontWeight: '600', color: 'var(--次要文字颜色)' },
            }),
            创建元素('p', {
              textContent: 当前角色.普通回复,
              style: { margin: '0', fontSize: '13px', lineHeight: '1.6', color: 'var(--次要文字颜色)' },
            }),
          ],
        }),
        创建元素('div', {
          style: {
            padding: '14px 16px',
            borderRadius: '12px',
            border: '1px solid rgba(var(--主色调-rgb), 0.35)',
            backgroundColor: 'rgba(var(--主色调-rgb), 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          },
          children: [
            创建元素('span', {
              textContent: `接入 Say As MCP（模仿「${当前角色.名称}」）`,
              style: { fontSize: '12px', fontWeight: '700', color: 'var(--主色调)' },
            }),
            创建元素('p', {
              textContent: 当前角色.注入后回复,
              style: { margin: '0', fontSize: '14px', lineHeight: '1.7', color: 'var(--文字颜色)' },
            }),
          ],
        }),
      ],
    })

    this.内容容器.replaceChildren(左侧卡片, 右侧卡片)
  }
}
