import {
  取写作任务摘要,
  统计流程进度,
  type 写作任务,
  type 写作任务摘要,
  type 写作任务状态,
} from '../../../model/writing/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 成功提示 } from '../../global/manager/toast-manager'
import { 监听写作任务 } from '../../global/manager/writing-task-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 滚动容器 } from '../general/base/scroll-container'
import { 写作流程图组件 } from './writing-flow-chart'

type 发出事件类型 = {}
type 监听事件类型 = {}

let 卡片样式 = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--间距-3)',
  padding: 'var(--间距-4)',
  background: 'var(--面板背景颜色)',
  border: '1px solid var(--边框颜色)',
  borderRadius: 'var(--圆角-大)',
  minWidth: '0',
} as const

function 取状态颜色(状态: 写作任务状态): string {
  switch (状态) {
    case '运行中':
      return 'var(--信息前景)'
    case '成功':
      return 'var(--成功前景)'
    case '失败':
      return 'var(--错误前景)'
    case '已中断':
      return 'var(--警告前景)'
  }
}

function 格式化耗时(毫秒: number): string {
  let 秒 = Math.max(0, Math.round(毫秒 / 1000))
  return 秒 < 60 ? `${String(秒)} 秒` : `${String(Math.floor(秒 / 60))} 分 ${String(秒 % 60)} 秒`
}

export class 写作工作台组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-workbench', this)
  }

  private 任务列表: 写作任务摘要[] = []
  private 当前任务: 写作任务 | null = null
  private 当前id: string | null = null

  private 列表容器 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } })
  private 详情容器 = 创建元素('section', { style: { ...卡片样式, flex: '3 1 420px' } })
  private 进度文本 = 创建元素('span', { style: { fontSize: '13px', color: 'var(--次要文字颜色)' } })
  private 流程图 = new 写作流程图组件()

  protected override async 当加载时(): Promise<void> {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'block'
    宿主样式.width = '100%'
    宿主样式.height = '100%'
    宿主样式.minWidth = '0'
    宿主样式.minHeight = '0'

    let 左栏 = 创建元素('section', {
      style: { ...卡片样式, flex: '1 1 240px' },
      children: [创建元素('strong', { textContent: '写作任务' }), this.列表容器],
    })
    let 滚动 = new 滚动容器()
    滚动.append(
      创建元素('div', {
        style: {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          gap: 'var(--间距-4)',
          padding: 'var(--间距-4)',
        },
        children: [左栏, this.详情容器],
      }),
    )
    this.shadow.replaceChildren(滚动)
    this.渲染列表()
    this.渲染详情()

    this.注册清理(
      监听写作任务(
        (任务): void => this.收到任务(任务),
        (): void => this.安全执行(async (): Promise<void> => await this.加载任务()),
      ),
    )
    let 计时器 = window.setInterval((): void => this.更新进度文本(), 1000)
    this.注册清理((): void => window.clearInterval(计时器))
    await this.加载任务()
  }

  private async 加载任务(): Promise<void> {
    let 结果 = await API管理器.请求postJson并处理错误('/api/project/writing/task-list', {}, { 信号: this.渲染信号 })
    // 读取期间可能已经收到更新的任务，以收到的为准
    let 已有 = new Map(this.任务列表.map((项) => [项.id, 项]))
    this.任务列表 = 结果.tasks.map((项) => {
      let 本地 = 已有.get(项.id)
      return 本地 !== undefined && 本地.status !== '运行中' ? 本地 : 项
    })
    this.渲染列表()
    let 目标 = this.当前id ?? this.任务列表[0]?.id
    if (目标 !== undefined) await this.选中任务(目标)
  }

  private async 选中任务(任务id: string): Promise<void> {
    this.当前id = 任务id
    this.渲染列表()
    let 结果 = await API管理器.请求postJson并处理错误(
      '/api/project/writing/task-get',
      { taskId: 任务id },
      { 信号: this.渲染信号 },
    )
    // 等待期间可能已改选其他任务
    if (this.当前id !== 任务id) return
    this.当前任务 = 结果.task
    this.渲染详情()
  }

  private 收到任务(任务: 写作任务): void {
    let 摘要 = 取写作任务摘要(任务)
    let 位置 = this.任务列表.findIndex((项) => 项.id === 任务.id)
    if (位置 === -1) {
      this.任务列表 = [摘要, ...this.任务列表]
      // 新任务自动打开；正在看另一个运行中的任务时不打断
      if (this.当前任务?.status !== '运行中') this.当前id = 任务.id
    } else {
      this.任务列表 = this.任务列表.map((项) => (项.id === 任务.id ? 摘要 : 项))
    }
    this.渲染列表()
    if (this.当前id !== 任务.id) return
    let 只有流程变化 = this.当前任务?.id === 任务.id && this.当前任务.status === 任务.status
    this.当前任务 = 任务
    if (只有流程变化) {
      this.流程图.设置流程(任务.flow)
      this.更新进度文本()
    } else {
      this.渲染详情()
    }
  }

  private 渲染列表(): void {
    if (this.任务列表.length === 0) {
      this.列表容器.replaceChildren(
        创建元素('div', {
          textContent: '还没有任务。请先在「MCP 接入」页连接你的智能体，再让它写作，任务会实时出现在这里。',
          style: { fontSize: '13px', color: 'var(--次要文字颜色)', lineHeight: '1.6' },
        }),
      )
      return
    }
    this.列表容器.replaceChildren(
      ...this.任务列表.map((任务) => {
        let 选中 = 任务.id === this.当前id
        let 按钮 = 创建元素('button', {
          type: 'button',
          style: {
            textAlign: 'left',
            padding: '10px 12px',
            borderRadius: 'var(--圆角-中)',
            border: `1px solid ${选中 ? 'var(--主色调)' : 'var(--边框颜色)'}`,
            background: 选中 ? 'var(--主色调-极淡)' : 'var(--背景颜色)',
            color: 'var(--文字颜色)',
            fontFamily: 'inherit',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            minWidth: '0',
          },
          onclick: (): void => this.安全执行(async (): Promise<void> => await this.选中任务(任务.id)),
          children: [
            创建元素('span', {
              textContent: 任务.request,
              style: {
                maxWidth: '100%',
                fontSize: '13px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
            }),
            创建元素('span', {
              style: { fontSize: '12px', color: 'var(--次要文字颜色)' },
              children: [
                创建元素('span', { textContent: 任务.status, style: { color: 取状态颜色(任务.status) } }),
                ` · ${new Date(任务.createdAt).toLocaleString()}`,
              ],
            }),
          ],
        })
        按钮.setAttribute('aria-pressed', String(选中))
        return 按钮
      }),
    )
  }

  private 更新进度文本(): void {
    let 任务 = this.当前任务
    if (任务 === null) return
    let 耗时 = 任务.elapsedMs ?? (任务.status === '运行中' ? Date.now() - new Date(任务.createdAt).getTime() : null)
    let 耗时文本 = 耗时 === null ? '' : ` · ${格式化耗时(耗时)}`
    if (任务.flow === null) {
      this.进度文本.textContent = `${任务.status === '运行中' ? '正在规划步骤' : '没有规划出步骤'}${耗时文本}`
      return
    }
    let 进度 = 统计流程进度(任务.flow)
    let 当前 = 进度.当前 === null ? '' : `，正在进行：${进度.当前}`
    this.进度文本.textContent = `已完成 ${String(进度.已完成)}/${String(进度.总数)} 步${当前}${耗时文本}`
  }

  private 渲染详情(): void {
    let 任务 = this.当前任务
    if (任务 === null) {
      this.详情容器.replaceChildren(
        创建元素('div', {
          textContent: '选中一个任务，这里会显示它的流程图、进度和成稿。',
          style: { fontSize: '13px', color: 'var(--次要文字颜色)' },
        }),
      )
      return
    }
    this.更新进度文本()
    this.流程图.设置流程(任务.flow)

    let 子元素: HTMLElement[] = [
      创建元素('div', {
        style: { display: 'flex', gap: 'var(--间距-3)', alignItems: 'baseline', flexWrap: 'wrap' },
        children: [
          创建元素('strong', { textContent: 任务.status, style: { color: 取状态颜色(任务.status) } }),
          this.进度文本,
        ],
      }),
      创建元素('div', {
        textContent: 任务.request,
        style: {
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          fontSize: '13px',
          lineHeight: '1.6',
          maxHeight: '160px',
          overflowY: 'auto',
          color: 'var(--次要文字颜色)',
        },
      }),
      this.流程图,
    ]
    if (任务.error !== null) {
      子元素.push(
        创建元素('div', {
          textContent: 任务.error,
          style: { color: 'var(--错误前景)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: '13px' },
        }),
      )
    }
    let 正文 = 任务.text
    if (正文 !== null) {
      子元素.push(
        创建元素('article', {
          textContent: 正文,
          style: {
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            lineHeight: '1.8',
            padding: 'var(--间距-4)',
            borderRadius: 'var(--圆角-中)',
            background: 'var(--背景颜色)',
            border: '1px solid var(--边框颜色)',
          },
        }),
      )
    }
    if (任务.status !== '运行中') 子元素.push(this.创建操作栏(任务, 正文))
    this.详情容器.replaceChildren(...子元素)
  }

  private 创建操作栏(任务: 写作任务, 正文: string | null): HTMLElement {
    let 按钮们: HTMLElement[] = []
    if (正文 !== null) {
      按钮们.push(
        new 普通按钮({
          文本: '复制正文',
          点击处理函数: async (): Promise<void> => {
            await navigator.clipboard.writeText(正文)
            成功提示('已复制正文')
          },
        }),
      )
    }
    按钮们.push(new 普通按钮({ 文本: '删除', 点击处理函数: async (): Promise<void> => await this.删除任务(任务.id) }))
    return 创建元素('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-2)' }, children: 按钮们 })
  }

  private async 删除任务(任务id: string): Promise<void> {
    if ((await 显示确认对话框('确定删除这个任务和它的成稿吗？删除后无法恢复。')) === false) return
    await API管理器.请求postJson并处理错误('/api/project/writing/task-delete', { taskId: 任务id })
    this.任务列表 = this.任务列表.filter((项) => 项.id !== 任务id)
    this.当前id = null
    this.当前任务 = null
    this.渲染列表()
    this.渲染详情()
    let 下一个 = this.任务列表[0]
    if (下一个 !== undefined) await this.选中任务(下一个.id)
  }
}
