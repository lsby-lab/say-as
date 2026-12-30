import {
  取写作任务摘要,
  type 写作任务,
  type 写作任务摘要,
  type 写作动态,
  type 写作消息,
} from '../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 信息提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 滚动容器 } from '../general/base/scroll-container'
import { 写作对话记录组件 } from './writing-conversation-log'
import {
  写入本地偏好,
  创建调试历史项,
  创建调试顶栏,
  初始化全屏宿主样式,
  解析调试模型参数,
  读取本地偏好,
  调试页面样式,
  连接调试实时频道,
  type 本地偏好,
} from './writing-debug-config'
import { 写作流程图组件 } from './writing-flow-chart'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 写作调试页面组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-debug-page', this)
  }

  private 任务列表: 写作任务摘要[] = []
  private 当前任务: 写作任务 | null = null
  private 当前id: string | null = null
  private 改稿模式 = false
  private AI列表: { id: string; model: string; baseUrl: string }[] = []
  private 理论选择框 = new Map<string, HTMLSelectElement>()
  private 偏好 = 读取本地偏好()
  private 正在提交 = false

  private 模型标签 = 创建元素('span', { className: 'model-badge', textContent: '正在加载环境变量 AI 配置' })
  private AI选择框 = 创建元素('select')
  private 温度输入 = 创建元素('input', { type: 'number', step: '0.1', min: '0', max: '2', placeholder: '默认' })
  private TopP输入 = 创建元素('input', { type: 'number', step: '0.05', min: '0', max: '1', placeholder: '默认' })
  private MaxTokens输入 = 创建元素('input', { type: 'number', step: '100', min: '1', placeholder: '默认' })
  private 思考强度选择 = 创建元素('select', {
    children: [
      创建元素('option', { value: '', textContent: '默认' }),
      创建元素('option', { value: 'low', textContent: 'low' }),
      创建元素('option', { value: 'medium', textContent: 'medium' }),
      创建元素('option', { value: 'high', textContent: 'high' }),
    ],
  })

  private 新写按钮 = 创建元素('button', { type: 'button', className: 'mode-tab', textContent: '从零新写' })
  private 改稿按钮 = 创建元素('button', { type: 'button', className: 'mode-tab', textContent: '现有稿件改稿' })
  private 需求输入 = 创建元素('textarea', { rows: 4, placeholder: '输入写作要求、背景事实、人物和字数限制' })
  private 原文输入 = 创建元素('textarea', { rows: 4, placeholder: '贴入需要修改的现有稿件原文' })
  private 原文区 = 创建元素('div', { className: 'field' })
  private 理论区 = 创建元素('div', { className: 'theory-grid' })
  private 理论整块 = 创建元素('div', { className: 'field' })
  private 运行按钮: 普通按钮
  private 历史容器 = 创建元素('div', { className: 'history-list' })

  private 详情容器 = 创建元素('section', { className: 'detail' })
  private 规划提示 = 创建元素('div', { style: { fontSize: '13px', color: 'var(--次要文字颜色)' } })
  private 流程图 = new 写作流程图组件({ 方向: '横向', 显示说明: true })
  private 停止按钮: 普通按钮
  private 流程头 = 创建元素('div', { className: 'flow-head' })
  private 流程区: HTMLElement
  private 对话记录 = new 写作对话记录组件()

  public constructor() {
    super()
    this.对话记录.style.flex = '1 1 0'
    this.运行按钮 = new 普通按钮({
      文本: '开始调试运行',
      点击处理函数: async (): Promise<void> => await this.提交运行(),
    })
    this.停止按钮 = new 普通按钮({
      文本: '停止当前任务',
      点击处理函数: async (): Promise<void> => {
        if (this.当前任务 !== null) await this.停止任务(this.当前任务.id)
      },
    })
    this.流程头.replaceChildren(this.规划提示, this.停止按钮)
    this.流程区 = 创建元素('div', { className: 'flow-area', children: [this.流程头, this.流程图] })
    this.流程图.监听发出事件('点击节点', (事件): void => {
      if (this.对话记录.跳到节点(事件.detail.名称) === false) 信息提示('这一步还没有对话')
    })
    this.对话记录.监听发出事件('请求删除', async (事件): Promise<void> => await this.删除任务(事件.detail.任务id))
    this.新写按钮.onclick = (): void => {
      this.切换模式(false)
      this.保存偏好()
    }
    this.改稿按钮.onclick = (): void => {
      this.切换模式(true)
      this.保存偏好()
    }
    this.AI选择框.onchange = (): void => {
      this.更新模型徽章()
      this.保存偏好()
    }
    this.温度输入.oninput = (): void => this.保存偏好()
    this.TopP输入.oninput = (): void => this.保存偏好()
    this.MaxTokens输入.oninput = (): void => this.保存偏好()
    this.思考强度选择.onchange = (): void => this.保存偏好()
    this.需求输入.oninput = (): void => this.保存偏好()
    this.原文输入.oninput = (): void => this.保存偏好()
  }

  protected override async 当加载时(): Promise<void> {
    初始化全屏宿主样式(this.获得宿主样式())

    this.恢复本地输入()
    this.原文区.replaceChildren(创建元素('label', { textContent: '现有稿件原文' }), this.原文输入)
    this.理论整块.replaceChildren(创建元素('label', { textContent: '理论搭配' }), this.理论区)

    let 顶栏 = 创建调试顶栏(this.模型标签)

    let 参数项们: [string, HTMLElement][] = [
      ['temperature', this.温度输入],
      ['top_p', this.TopP输入],
      ['max_tokens', this.MaxTokens输入],
      ['reasoning_effort', this.思考强度选择],
    ]
    let 参数区 = 创建元素('div', {
      className: 'field',
      children: [
        创建元素('label', { textContent: '模型参数' }),
        创建元素('div', {
          className: 'params-grid',
          children: 参数项们.map(([标题, 控件]) =>
            创建元素('div', { className: 'param-item', children: [创建元素('span', { textContent: 标题 }), 控件] }),
          ),
        }),
      ],
    })

    let 左侧滚动 = new 滚动容器()
    左侧滚动.replaceChildren(
      创建元素('div', {
        className: 'sidebar-inner',
        children: [
          创建元素('div', {
            className: 'field',
            children: [创建元素('label', { textContent: '调试模型（来自环境变量）' }), this.AI选择框],
          }),
          参数区,
          创建元素('div', { className: 'mode-tabs', children: [this.新写按钮, this.改稿按钮] }),
          创建元素('div', {
            className: 'field',
            children: [创建元素('label', { textContent: '写作要求' }), this.需求输入],
          }),
          this.原文区,
          this.理论整块,
          this.运行按钮,
          创建元素('div', {
            className: 'field',
            children: [创建元素('label', { textContent: '本次调试记录' }), this.历史容器],
          }),
        ],
      }),
    )

    this.shadow.replaceChildren(
      创建元素('style', { textContent: 调试页面样式 }),
      创建元素('div', {
        className: 'root',
        children: [
          顶栏,
          创建元素('div', {
            className: 'layout',
            children: [创建元素('aside', { className: 'sidebar', children: 左侧滚动 }), this.详情容器],
          }),
        ],
      }),
    )

    this.切换模式(this.偏好.改稿模式 ?? false)
    this.渲染历史()
    this.渲染详情()

    await this.初始化数据()
    void 连接调试实时频道({
      信号: this.渲染信号,
      是重连: false,
      收到动态: (动态): void => this.收到动态(动态),
      重连刷新: async (): Promise<void> => await this.初始化数据(),
    })
  }

  private 恢复本地输入(): void {
    this.温度输入.value = this.偏好.temperature ?? ''
    this.TopP输入.value = this.偏好.topP ?? ''
    this.MaxTokens输入.value = this.偏好.maxTokens ?? ''
    this.思考强度选择.value = this.偏好.reasoningEffort ?? ''
    this.需求输入.value = this.偏好.request ?? ''
    this.原文输入.value = this.偏好.existingText ?? ''
  }

  private 保存偏好(): void {
    let 理论表: Record<string, string> = {}
    for (let [岗位, 选择框] of this.理论选择框.entries()) {
      if (选择框.value !== '') 理论表[岗位] = 选择框.value
    }
    let 强度 = this.思考强度选择.value
    let 有效强度: 本地偏好['reasoningEffort'] = 强度 === 'low' || 强度 === 'medium' || 强度 === 'high' ? 强度 : ''
    let 下一份: 本地偏好 = {
      ...(this.AI选择框.value !== ''
        ? { aiId: this.AI选择框.value }
        : this.偏好.aiId !== undefined
          ? { aiId: this.偏好.aiId }
          : {}),
      temperature: this.温度输入.value,
      topP: this.TopP输入.value,
      maxTokens: this.MaxTokens输入.value,
      reasoningEffort: 有效强度,
      改稿模式: this.改稿模式,
      request: this.需求输入.value,
      existingText: this.原文输入.value,
      theories: 理论表,
    }
    this.偏好 = 下一份
    写入本地偏好(下一份)
  }

  private 切换模式(改稿: boolean): void {
    this.改稿模式 = 改稿
    this.新写按钮.dataset['active'] = String(改稿 === false)
    this.改稿按钮.dataset['active'] = String(改稿)
    this.原文区.style.display = 改稿 ? 'flex' : 'none'
    this.理论整块.style.display = 改稿 ? 'none' : 'flex'
  }

  private async 初始化数据(): Promise<void> {
    let 结果 = await API管理器.请求postJson('/api/project/writing-debug/list', {}, { 信号: this.渲染信号 })
    if (结果.status !== 'success') {
      this.模型标签.dataset['error'] = 'true'
      this.模型标签.textContent = 结果.data
      return
    }
    let { tasks, theories, ais } = 结果.data
    this.AI列表 = ais
    this.渲染AI选择器()
    this.渲染理论选择器(theories.岗们)
    this.任务列表 = tasks
    this.渲染历史()
    let 目标 = this.当前id ?? this.任务列表[0]?.id
    if (目标 !== undefined) await this.选中任务(目标)
  }

  private 渲染AI选择器(): void {
    if (this.AI列表.length === 0) {
      this.AI选择框.replaceChildren(
        创建元素('option', { value: '', textContent: '未检测到 *_BASE_URL / *_API_KEY / *_MODEL' }),
      )
      this.更新模型徽章()
      return
    }
    this.AI选择框.replaceChildren(
      ...this.AI列表.map((项) => 创建元素('option', { value: 项.id, textContent: `${项.id} (${项.model})` })),
    )
    let 上次 = this.偏好.aiId
    if (上次 !== undefined && this.AI列表.some((项) => 项.id === 上次)) {
      this.AI选择框.value = 上次
    } else if (this.AI列表[0] !== undefined) {
      this.AI选择框.value = this.AI列表[0].id
      this.保存偏好()
    }
    this.更新模型徽章()
  }

  private 更新模型徽章(): void {
    let 当前 = this.AI列表.find((项) => 项.id === this.AI选择框.value)
    if (当前 === undefined) {
      this.模型标签.dataset['error'] = 'true'
      this.模型标签.textContent = '未在环境变量中找到可用的 *_BASE_URL / *_API_KEY / *_MODEL 配置'
      return
    }
    this.模型标签.dataset['error'] = 'false'
    this.模型标签.textContent = `${当前.id} · ${当前.model} · ${当前.baseUrl}`
  }

  private 渲染理论选择器(岗们: { 岗位: string; 可选: string[] }[]): void {
    this.理论选择框.clear()
    let 已选 = this.偏好.theories ?? {}
    this.理论区.replaceChildren(
      ...岗们.map(({ 岗位, 可选 }) => {
        let 选择框 = 创建元素('select', {
          children: [
            创建元素('option', { value: '', textContent: '随机抽签' }),
            ...可选.map((名称) => 创建元素('option', { value: 名称, textContent: 名称 })),
          ],
          onchange: (): void => this.保存偏好(),
        })
        let 上次理论 = 已选[岗位]
        if (上次理论 !== undefined && 可选.includes(上次理论)) 选择框.value = 上次理论
        this.理论选择框.set(岗位, 选择框)
        return 创建元素('div', { className: 'theory-row', children: [创建元素('span', { textContent: 岗位 }), 选择框] })
      }),
    )
  }

  private async 提交运行(): Promise<void> {
    if (this.正在提交 === true) return
    let 需求 = this.需求输入.value.trim()
    if (需求 === '') {
      错误提示('请先输入写作要求')
      return
    }
    let 原文 = this.改稿模式 ? this.原文输入.value.trim() : null
    if (this.改稿模式 === true && (原文 === null || 原文 === '')) {
      错误提示('改稿模式下请贴入现有稿件原文')
      return
    }

    let 模型参数: ReturnType<typeof 解析调试模型参数>
    try {
      模型参数 = 解析调试模型参数({
        temperature: this.温度输入.value,
        topP: this.TopP输入.value,
        maxTokens: this.MaxTokens输入.value,
        reasoningEffort: this.思考强度选择.value,
      })
    } catch (错误) {
      错误提示(错误 instanceof Error ? 错误.message : String(错误))
      return
    }

    let 理论搭配: Record<string, string> = {}
    if (this.改稿模式 === false) {
      for (let [岗位, 选择框] of this.理论选择框.entries()) {
        if (选择框.value !== '') 理论搭配[岗位] = 选择框.value
      }
    }

    this.正在提交 = true
    this.运行按钮.设置禁用(true)
    try {
      let 结果 = await API管理器.请求postJson(
        '/api/project/writing-debug/start',
        {
          request: 需求,
          existingText: 原文,
          ...(this.AI选择框.value !== '' ? { aiId: this.AI选择框.value } : {}),
          ...(Object.keys(模型参数).length > 0 ? { modelParams: 模型参数 } : {}),
          ...(Object.keys(理论搭配).length > 0 ? { theories: 理论搭配 } : {}),
        },
        { 信号: this.渲染信号 },
      )
      if (结果.status !== 'success') {
        错误提示(结果.data)
        return
      }
      this.当前id = 结果.data.task.id
      this.收到动态({ task: 结果.data.task, newMessages: [] })
    } finally {
      this.正在提交 = false
      this.运行按钮.设置禁用(false)
    }
  }

  private async 停止任务(任务id: string): Promise<void> {
    let 结果 = await API管理器.请求postJson(
      '/api/project/writing-debug/stop',
      { taskId: 任务id },
      { 信号: this.渲染信号 },
    )
    if (结果.status !== 'success') {
      错误提示(结果.data)
      return
    }
    this.收到动态({ task: 结果.data.task, newMessages: [] })
  }

  private 更新按钮状态(): void {
    let 运行中 = this.当前任务?.status === '运行中'
    this.停止按钮.style.display = 运行中 ? 'inline-flex' : 'none'
    this.停止按钮.设置禁用(运行中 === false)
  }

  private async 选中任务(任务id: string): Promise<void> {
    this.当前id = 任务id
    this.渲染历史()
    let 结果 = await API管理器.请求postJson(
      '/api/project/writing-debug/get',
      { taskId: 任务id },
      { 信号: this.渲染信号 },
    )
    if (结果.status !== 'success' || this.当前id !== 任务id) return
    this.打开任务(结果.data.task, 结果.data.messages)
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
      if (this.当前任务?.status !== '运行中') this.当前id = 任务.id
    } else {
      this.任务列表 = this.任务列表.map((项) => (项.id === 任务.id ? 摘要 : 项))
    }
    this.渲染历史()
    if (this.当前id !== 任务.id) return
    let 刚开始 = 任务.status === '运行中' && 任务.flow === null && 新消息.length === 0
    if (this.当前任务?.id !== 任务.id && 刚开始) {
      this.打开任务(任务, [])
      return
    }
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
  }

  private 渲染历史(): void {
    if (this.任务列表.length === 0) {
      this.历史容器.replaceChildren(
        创建元素('div', {
          textContent: '还没有调试记录，填好要求点「开始调试运行」。',
          style: { fontSize: '12px', color: 'var(--次要文字颜色)' },
        }),
      )
      return
    }
    this.历史容器.replaceChildren(
      ...this.任务列表.map((任务) =>
        创建调试历史项({
          任务,
          选中: 任务.id === this.当前id,
          点击选中: (): void => this.安全执行(async (): Promise<void> => await this.选中任务(任务.id)),
          点击停止: (): void => this.安全执行(async (): Promise<void> => await this.停止任务(任务.id)),
        }),
      ),
    )
  }

  private 更新规划提示(任务: 写作任务): void {
    this.更新按钮状态()
    this.规划提示.textContent =
      任务.flow === null
        ? 任务.status === '运行中'
          ? '正在开始'
          : '任务没有开始'
        : `创建时间 ${new Date(任务.createdAt).toLocaleTimeString()}`
    this.流程头.style.display = 任务.flow === null || 任务.status === '运行中' ? 'flex' : 'none'
  }

  private async 删除任务(任务id: string): Promise<void> {
    if ((await 显示确认对话框('确定删除这条调试记录吗？删除后无法恢复。')) === false) return
    let 结果 = await API管理器.请求postJson('/api/project/writing-debug/delete', { taskId: 任务id })
    if (结果.status !== 'success') {
      错误提示(结果.data)
      return
    }
    this.任务列表 = this.任务列表.filter((项) => 项.id !== 任务id)
    if (this.当前id !== 任务id) {
      this.渲染历史()
      return
    }
    this.当前id = null
    this.当前任务 = null
    this.对话记录.清空()
    this.渲染历史()
    this.渲染详情()
    let 下一个 = this.任务列表[0]
    if (下一个 !== undefined) await this.选中任务(下一个.id)
  }

  private 渲染详情(): void {
    let 任务 = this.当前任务
    if (任务 === null) {
      this.详情容器.replaceChildren(
        创建元素('div', {
          textContent:
            '在左侧选择 AI、配置参数并输入需求后点击「开始调试运行」，这里会实时显示流程图与每一步的 Prompt / 回答日志。点击流程图节点可查看参数与抽签结果。',
          style: { padding: 'var(--间距-4)', fontSize: '13px', color: 'var(--次要文字颜色)' },
        }),
      )
      return
    }
    this.更新规划提示(任务)
    if (this.流程区.parentElement !== this.详情容器) this.详情容器.replaceChildren(this.流程区, this.对话记录)
  }
}
