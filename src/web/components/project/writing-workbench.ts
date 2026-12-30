import {
  取写作任务摘要,
  type 写作任务,
  type 写作任务摘要,
  type 写作任务状态,
  type 写作动态,
  type 写作消息,
} from '../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 右键菜单管理器 } from '../../global/manager/context-menu-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 信息提示, 成功提示 } from '../../global/manager/toast-manager'
import { 监听写作任务 } from '../../global/manager/writing-task-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 滚动容器 } from '../general/base/scroll-container'
import { 创建版本升级按钮 } from './system/offline-notice'
import { 写作对话记录组件 } from './writing-conversation-log'
import { 写作流程图组件 } from './writing-flow-chart'
import { 写作正文预览组件 } from './writing-text-preview'

type 发出事件类型 = {}
type 监听事件类型 = {}

let 布局样式 = `
  .layout { display: grid; grid-template-columns: 260px minmax(0, 1fr); height: 100%; min-height: 0; }
  .task-list { min-width: 0; min-height: 0; border-right: 1px solid var(--边框颜色); }
  .task-detail { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .task-body { display: flex; flex: 1 1 0; min-width: 0; min-height: 0; }
  .task-body > lsby-writing-conversation-log { flex: 2 1 0; }
  .task-body > lsby-writing-text-preview { flex: 3 1 0; border-left: 1px solid var(--边框颜色); }
  .task-body[data-text='none'] > lsby-writing-text-preview { display: none !important; }
  .task-body[data-text='expanded'] > lsby-writing-conversation-log { display: none !important; }
  @media (max-width: 900px) {
    .task-body { flex-direction: column; }
    .task-body > lsby-writing-conversation-log { flex-grow: 1; }
    .task-body > lsby-writing-text-preview { border-left: none; border-top: 1px solid var(--边框颜色); }
    .layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 28%) minmax(0, 1fr); }
    .task-list { border-right: none; border-bottom: 1px solid var(--边框颜色); }
  }
`

function 取状态颜色(状态: 写作任务状态): string {
  switch (状态) {
    case '运行中':
      return 'var(--信息前景)'
    case '成功':
      return 'var(--成功前景)'
    case '失败':
      return 'var(--错误前景)'
    case '未完成':
      return 'var(--警告前景)'
  }
}

export class 写作工作台组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-workbench', this)
  }

  private 任务列表: 写作任务摘要[] = []
  private 当前任务: 写作任务 | null = null
  private 当前id: string | null = null
  private 取消更新按钮监听: (() => void) | undefined = undefined

  private 列表容器 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } })
  private 详情容器 = 创建元素('section', { className: 'task-detail' })
  private 规划提示 = 创建元素('div', { style: { fontSize: '13px', color: 'var(--次要文字颜色)' } })
  private 流程图 = new 写作流程图组件({ 方向: '横向', 显示说明: false })
  private 流程区 = 创建元素('div', {
    style: { flexShrink: '0', padding: 'var(--间距-3) var(--间距-4)', borderBottom: '1px solid var(--边框颜色)' },
    children: [this.规划提示, this.流程图],
  })
  private 对话记录 = new 写作对话记录组件()
  private 正文预览 = new 写作正文预览组件()
  private 预览已展开 = false
  private 内容区 = 创建元素('div', { className: 'task-body', children: [this.对话记录, this.正文预览] })

  public constructor() {
    super()
    this.正文预览.监听发出事件('切换展开', (事件): void => {
      this.预览已展开 = 事件.detail.已展开
      this.更新预览()
    })
    this.流程图.监听发出事件('点击节点', (事件): void => {
      if (this.预览已展开 === true) this.正文预览.收起()
      if (this.对话记录.跳到节点(事件.detail.名称) === false) 信息提示('这一步还没有对话')
    })
    this.对话记录.监听发出事件('请求删除', async (事件): Promise<void> => await this.删除任务(事件.detail.任务id))
  }

  protected override 当卸载时(): void {
    this.取消更新按钮监听?.()
    this.取消更新按钮监听 = undefined
  }

  protected override async 当加载时(): Promise<void> {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'block'
    宿主样式.width = '100%'
    宿主样式.height = '100%'
    宿主样式.minWidth = '0'
    宿主样式.minHeight = '0'

    this.取消更新按钮监听?.()
    let { 按钮: 升级按钮, 销毁: 销毁升级按钮 } = 创建版本升级按钮()
    this.取消更新按钮监听 = 销毁升级按钮

    let 列表头部 = 创建元素('div', {
      style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--间距-2)' },
      children: [创建元素('strong', { textContent: '写作任务' }), 升级按钮],
    })

    let 列表滚动 = new 滚动容器()
    列表滚动.append(
      创建元素('div', {
        style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)', padding: 'var(--间距-4)' },
        children: [列表头部, this.列表容器],
      }),
    )
    this.shadow.replaceChildren(
      创建元素('style', { textContent: 布局样式 }),
      创建元素('div', {
        className: 'layout',
        children: [创建元素('section', { className: 'task-list', children: 列表滚动 }), this.详情容器],
      }),
    )
    this.渲染列表()
    this.渲染详情()

    this.注册清理(
      监听写作任务(
        (动态): void => this.收到动态(动态),
        (): void => this.安全执行(async (): Promise<void> => await this.加载任务()),
      ),
    )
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
    this.打开任务(结果.task, 结果.messages)
  }

  private 打开任务(任务: 写作任务, 消息列表: 写作消息[]): void {
    this.当前任务 = 任务
    this.流程图.切换流程(任务.flow)
    this.渲染详情()
    this.对话记录.显示任务(任务, 消息列表)
  }

  private 收到动态({ task: 任务, newMessages: 新消息 }: 写作动态): void {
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
    let 刚开始 = 任务.status === '运行中' && 任务.flow === null && 新消息.length === 0
    if (this.当前任务?.id !== 任务.id && 刚开始) {
      this.打开任务(任务, [])
      return
    }
    // 读取任务期间到达的消息可能已包含在读取结果中，也可能晚于它
    let 已有条数 = this.当前任务?.id === 任务.id ? this.对话记录.获得消息条数() : null
    let 待加 = 新消息.filter((消息) => 消息.序号 >= (已有条数 ?? 0))
    let 首条 = 待加[0]
    if (已有条数 === null || (首条 !== undefined && 首条.序号 !== 已有条数)) {
      this.安全执行(async (): Promise<void> => await this.选中任务(任务.id))
      return
    }
    this.当前任务 = 任务
    this.流程图.设置流程(任务.flow)
    this.更新规划提示(任务)
    this.对话记录.追加(任务, 待加)
    // 预览出现会改变对话栏的宽度，须在对话记录判断是否贴底之后
    this.更新预览()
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
          oncontextmenu: (事件): void => {
            事件.preventDefault()
            this.打开任务菜单(事件.clientX, 事件.clientY, 任务)
          },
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

  private 更新规划提示(任务: 写作任务): void {
    this.规划提示.style.display = 任务.flow === null ? 'block' : 'none'
    this.规划提示.textContent = 任务.status === '运行中' ? '正在开始' : '任务没有开始'
  }

  private 更新预览(): void {
    let 正文 = this.当前任务?.text ?? null
    this.内容区.dataset['text'] = 正文 === null ? 'none' : this.预览已展开 ? 'expanded' : 'shown'
    if (正文 !== null) this.正文预览.设置正文(正文)
  }

  private 渲染详情(): void {
    let 任务 = this.当前任务
    if (任务 === null) {
      this.详情容器.replaceChildren(
        创建元素('div', {
          textContent: '选中一个任务，这里会显示它的流程图、每一步的对话和写好的成稿。',
          style: { padding: 'var(--间距-4)', fontSize: '13px', color: 'var(--次要文字颜色)' },
        }),
      )
      return
    }
    this.更新规划提示(任务)
    this.更新预览()
    if (this.流程区.parentElement !== this.详情容器) this.详情容器.replaceChildren(this.流程区, this.内容区)
  }

  private 打开任务菜单(x: number, y: number, 任务: 写作任务摘要): void {
    右键菜单管理器.获得实例().显示菜单(x, y, [
      {
        文本: '复制任务 ID',
        回调: async (): Promise<void> => {
          await navigator.clipboard.writeText(任务.id)
          成功提示('已复制任务 ID')
        },
      },
      {
        文本: '复制需求',
        回调: async (): Promise<void> => {
          await navigator.clipboard.writeText(任务.request)
          成功提示('已复制需求')
        },
      },
      {
        文本: '复制成稿正文',
        禁用: 任务.status !== '成功',
        回调: async (): Promise<void> => {
          let 正文 =
            this.当前任务?.id === 任务.id
              ? this.当前任务.text
              : (
                  await API管理器.请求postJson并处理错误(
                    '/api/project/writing/task-get',
                    { taskId: 任务.id },
                    { 信号: this.渲染信号 },
                  )
                ).task.text
          if (正文 === null) {
            信息提示('这个任务还没有成稿')
            return
          }
          await navigator.clipboard.writeText(正文)
          成功提示('已复制成稿正文')
        },
      },
      '分隔符',
      {
        文本: '删除任务',
        危险: true,
        禁用: 任务.status === '运行中',
        回调: async (): Promise<void> => await this.删除任务(任务.id),
      },
    ])
  }

  private async 删除任务(任务id: string): Promise<void> {
    if ((await 显示确认对话框('确定删除这个任务、它的对话记录和成稿吗？删除后无法恢复。')) === false) return
    await API管理器.请求postJson并处理错误('/api/project/writing/task-delete', { taskId: 任务id })
    this.任务列表 = this.任务列表.filter((项) => 项.id !== 任务id)
    if (this.当前id !== 任务id) {
      this.渲染列表()
      return
    }
    this.当前id = null
    this.当前任务 = null
    this.对话记录.清空()
    this.渲染列表()
    this.渲染详情()
    let 下一个 = this.任务列表[0]
    if (下一个 !== undefined) await this.选中任务(下一个.id)
  }
}
