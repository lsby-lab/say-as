import { 组件基类 } from '../../base/base'
import {
  停止本地AI连接,
  取AI连接状态,
  可使用本地AI连接,
  启用本地AI连接,
  撤销本地AI连接,
  监听AI连接状态,
} from '../../global/manager/style-relay-manager'
import { 构造中转MCP地址, 读取中转登记 } from '../../global/manager/style-relay-store'
import { 成功提示, 警告提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class MCP接入面板组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-style-mcp-panel', this)
  }

  private 状态文本元素: HTMLDivElement | null = null
  private 配置代码元素: HTMLPreElement | null = null
  private 取消监听: (() => void) | null = null

  protected override 当加载时(): void {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.width = '100%'
    宿主样式.minWidth = '0'

    let 容器 = 创建元素('section', {
      style: {
        width: 'min(900px, calc(100% - 32px))',
        margin: '0 auto',
        padding: 'var(--间距-5) 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-4)',
      },
    })

    let 标题区 = 创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [
        创建元素('h2', { textContent: 'MCP 本地智能体接入', style: { margin: '0', fontSize: '18px' } }),
        创建元素('p', {
          textContent:
            '通过中转服务让本地智能体（如 Claude Desktop、Cursor、Antigravity 等）接入 Say As 写作工具。智能体按规划出的步骤自己作答，不需要另外配置模型；流程图和进度会实时出现在「写作任务」页，使用期间请保持本页面打开。',
          style: { margin: '0', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
        }),
      ],
    })

    if (可使用本地AI连接() === false) {
      容器.append(
        标题区,
        创建元素('div', {
          textContent:
            '当前运行环境未启用纯前端 MCP 中转（需要 BUILD_TARGET = pure-frontend、LOCAL_MODE = true 且 MCP_RELAY_ENABLED = true）。',
          style: {
            padding: 'var(--间距-4)',
            background: 'var(--面板背景颜色)',
            border: '1px solid var(--边框颜色)',
            borderRadius: 'var(--圆角-大)',
            fontSize: 'var(--字号-正文)',
            color: 'var(--次要文字颜色)',
          },
        }),
      )
      this.shadow.replaceChildren(容器)
      return
    }

    let 状态文本 = 创建元素('div', {
      style: {
        padding: 'var(--间距-3)',
        background: 'var(--卡片背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-中)',
        fontSize: 'var(--字号-正文)',
        fontWeight: '500',
      },
    })
    this.状态文本元素 = 状态文本

    let 配置代码 = 创建元素('pre', {
      style: {
        margin: '0',
        padding: 'var(--间距-3)',
        background: 'var(--面板背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-中)',
        overflowX: 'auto',
        fontSize: 'var(--字号-小)',
        lineHeight: '1.5',
      },
    })
    this.配置代码元素 = 配置代码

    let 操作栏 = 创建元素('div', {
      style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-2)', alignItems: 'center' },
      children: [
        new 主要按钮({
          文本: '连接并生成配置',
          点击处理函数: async (): Promise<void> => {
            await 启用本地AI连接()
            this.刷新视图()
          },
        }),
        new 普通按钮({
          文本: '复制 MCP 配置 JSON',
          点击处理函数: async (): Promise<void> => {
            let 登记 = 读取中转登记()
            if (登记 === null) {
              警告提示('请先点击“连接并生成配置”')
              return
            }
            await navigator.clipboard.writeText(配置代码.textContent)
            成功提示('已复制 MCP 配置 JSON')
          },
        }),
        new 普通按钮({
          文本: '断开连接',
          点击处理函数: (): void => {
            停止本地AI连接()
          },
        }),
        new 普通按钮({
          文本: '撤销旧连接',
          点击处理函数: async (): Promise<void> => {
            await 撤销本地AI连接()
            成功提示('旧连接已撤销')
            this.刷新视图()
          },
        }),
      ],
    })

    let 卡片 = 创建元素('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
        padding: 'var(--间距-4)',
        background: 'var(--卡片背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
      },
      children: [状态文本, 操作栏, 配置代码],
    })

    容器.append(标题区, 卡片)
    this.shadow.replaceChildren(容器)

    this.取消监听 = 监听AI连接状态((): void => this.刷新视图())
    this.刷新视图()
  }

  protected override 当卸载时(): void {
    this.取消监听?.()
    this.取消监听 = null
  }

  private 刷新视图(): void {
    if (this.状态文本元素 !== null) {
      this.状态文本元素.textContent = `当前中转状态：${取AI连接状态()}`
    }
    if (this.配置代码元素 === null) return
    let 登记 = 读取中转登记()
    if (登记 === null) {
      this.配置代码元素.textContent = '尚未生成中转连接，点击上方“连接并生成配置”即可获取专属 MCP 地址与令牌。'
      return
    }
    let 地址 = 构造中转MCP地址(登记)
    this.配置代码元素.textContent = JSON.stringify(
      { mcpServers: { 'say-as': { url: 地址, headers: { Authorization: `Bearer ${登记.token}` } } } },
      null,
      2,
    )
  }
}
