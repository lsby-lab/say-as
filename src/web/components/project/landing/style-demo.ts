import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'

type 演示角色项 = {
  标识: string
  名称: string
  标签: string
  白话简介: string
  参数快照: string[]
  用户提问: string
  普通回复: string
  生成后回复: string
}

let 演示角色列表: 演示角色项[] = [
  {
    标识: 'tsundere',
    名称: '毒舌傲娇小前辈',
    标签: '居高挑衅 · 嘴硬心软',
    白话简介: '嘴上总嫌弃听话人笨手笨脚，喜欢反问和感叹连击，但其实认真负责，会在吐槽完把关心塞进最后一句。',
    参数快照: [
      '听话人：杂鱼大哥哥',
      '权力差：+0.45',
      '社交距离：0.18',
      '礼貌缓冲：直白率真',
      '语力偏好：情绪外放感叹',
      '句长倾向：短句为主（8~18字）',
    ],
    用户提问: '帮我提醒他今天早点睡，别再熬夜改代码了。',
    普通回复: '已经很晚了，为了您的身体健康，请停止加班并尽快休息。',
    生成后回复:
      '不会吧不会吧，怎么这个点了还在对着编译器发呆呀，杂鱼大哥哥？就这点 Bug 还要熬夜死磕，明天变熊猫眼可别找我哭哦。快去睡觉啦，我才不是在担心你呢！',
  },
  {
    标识: 'old-chatter',
    名称: '急躁老碎嘴',
    标签: '短句连发 · 爱绕旧账',
    白话简介: '说话又快又碎，几字一顿，爱把过去的事翻出来敲打两句，态度算不上客气，但心里还是护着人的。',
    参数快照: [
      '听话人：你小子',
      '权力差：+0.30',
      '社交距离：0.25',
      '允许现场闲笔：是',
      '停顿节奏：高频逗号急促',
      '句长倾向：极短碎句（4~10字）',
    ],
    用户提问: '帮我提醒他今天早点睡，别再熬夜改代码了。',
    普通回复: '请注意休息，熬夜写代码对身体不好，建议您早点睡觉，明天再继续工作。',
    生成后回复: '行了，关机吧，还盯什么盯。上回通宵完头晕了两天，忘啦？代码明天又不会长腿跑，早点睡，别等天亮再后悔。',
  },
  {
    标识: 'architect',
    名称: '冷面架构师',
    标签: '克制平稳 · 精准断言',
    白话简介: '情绪几乎不起伏，不讲废话也不兜圈子，习惯用系统容量和收益风险来下结论，句尾干脆利落。',
    参数快照: [
      '听话人：读者',
      '权力差：+0.20',
      '社交距离：0.65',
      '情绪波动：克制平稳',
      '修饰克制度：极简白描',
      '语域倾向：专业冷静',
    ],
    用户提问: '帮我提醒他今天早点睡，别再熬夜改代码了。',
    普通回复: '现在时间已经很晚了，请合理安排作息，早点休息保证睡眠。',
    生成后回复:
      '疲劳状态下的代码产出缺陷率明显升高，继续硬撑属于负收益操作。立刻挂起当前改动，先保证睡眠，明天白天一次收尾。',
  },
]

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 文风演示组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-style-demo', this)
  }

  private 当前标识: string = 演示角色列表[0]?.标识 ?? 'tsundere'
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
              textContent: '交互预览 · 参数化文风与普通提示词对比',
              style: { fontSize: '15px', fontWeight: '700', color: 'var(--文字颜色)' },
            }),
            创建元素('span', {
              textContent: '切换不同角色参数配置，查看同一意图经 Say As MCP 逆托管流水线生成后的表达差异',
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
              textContent: `角色档案：${当前角色.名称}`,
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
          textContent: `说话风格：${当前角色.白话简介}`,
        }),
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: '8px' },
          children: [
            创建元素('span', {
              textContent: '核心语言学参数快照',
              style: { fontSize: '12px', fontWeight: '600', color: 'var(--次要文字颜色)' },
            }),
            创建元素('div', {
              style: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
              children: 当前角色.参数快照.map(
                (参数文本): HTMLSpanElement =>
                  创建元素('span', {
                    textContent: 参数文本,
                    style: {
                      padding: '6px 10px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--卡片背景颜色)',
                      border: '1px solid var(--边框颜色)',
                      fontSize: '12px',
                      lineHeight: '1.4',
                      color: 'var(--文字颜色)',
                    },
                  }),
              ),
            }),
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
              textContent: `经 Say As 参数流水线生成（角色「${当前角色.名称}」）`,
              style: { fontSize: '12px', fontWeight: '700', color: 'var(--主色调)' },
            }),
            创建元素('p', {
              textContent: 当前角色.生成后回复,
              style: { margin: '0', fontSize: '14px', lineHeight: '1.7', color: 'var(--文字颜色)' },
            }),
          ],
        }),
      ],
    })

    this.内容容器.replaceChildren(左侧卡片, 右侧卡片)
  }
}
