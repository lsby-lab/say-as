import { 取写作任务摘要, type 写作任务摘要, type 写作动态 } from '../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 信息提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 写作代码编辑器组件 } from './writing-code-editor'
import {
  写入本地偏好,
  创建底部Tab栏,
  创建思考强度选择框,
  创建文件树文件夹节点,
  创建活动栏,
  创建设置浮层内容,
  创建调试顶栏,
  初始化全屏宿主样式,
  展示树右键菜单,
  执行批量删除节点,
  拍平数组为预览,
  提取任务快照列表,
  收集可见树节点键,
  格式化预览文本,
  渲染底栏面板内容,
  解析调试模型参数,
  计算点击后多选,
  读取本地偏好,
  调试页面样式,
  连接调试实时频道,
  type 底部视图,
  type 本地偏好,
  type 演化快照,
} from './writing-debug-config'
import { 组装工作台主区, 组装文件树面板 } from './writing-debug-panels'
import { 写作右侧演化面板组件, type 演化触发详情 } from './writing-right-panel'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 写作调试页面组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-debug-page', this)
  }

  private 任务列表: 写作任务摘要[] = []
  private 任务快照表 = new Map<string, 演化快照[]>()
  private 展开任务表 = new Set<string>()
  private 折叠快照表 = new Set<string>()
  private 多选节点表 = new Set<string>()
  private 多选锚点键: string | null = null
  private 右键菜单 = 创建元素('div', { className: 'context-menu' })
  private 当前任务id: string | null = null
  private 当前快照id: string | null = null
  private AI列表: { id: string; model: string; baseUrl: string }[] = []
  private 偏好 = 读取本地偏好()
  private 正在生成命题 = false
  private 显示文件树 = true
  private 显示新建框 = false
  private 显示设置 = false
  private 数组已手动编辑 = false
  private 底部Tab: 底部视图 = '演化参数'

  private 模型标签 = 创建元素('span', { className: 'model-badge', textContent: '正在加载 AI 配置' })
  private AI选择框 = 创建元素('select')
  private 温度输入 = 创建元素('input', { type: 'number', step: '0.1', min: '0', max: '2', placeholder: '默认' })
  private TopP输入 = 创建元素('input', { type: 'number', step: '0.05', min: '0', max: '1', placeholder: '默认' })
  private MaxTokens输入 = 创建元素('input', { type: 'number', step: '100', min: '1', placeholder: '默认' })
  private 思考强度选择 = 创建思考强度选择框()

  private 文件树按钮 = 创建元素('button', { type: 'button', className: 'act-btn', textContent: '文件' })
  private 设置按钮 = 创建元素('button', { type: 'button', className: 'act-btn', textContent: '设置' })
  private 新建按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '新建' })
  private 需求输入 = 创建元素('textarea', { rows: 3, placeholder: '输入写作要求生成初始命题' })
  private 生成按钮: 普通按钮
  private 新建区 = 创建元素('div', { className: 'new-task-box' })
  private 文件树容器 = 创建元素('div', { className: 'tree-list' })
  private 文件树区 = 创建元素('aside', { className: 'explorer-pane' })

  private 代码编辑器 = new 写作代码编辑器组件()
  private 预览内容 = 创建元素('div', { className: 'preview-body', textContent: '暂无可预览内容' })
  private 预览区 = 创建元素('div', { className: 'preview-col' })
  private 底部区 = 创建元素('section', { className: 'bottom-pane' })
  private 底部Tab按钮们 = new Map<底部视图, HTMLButtonElement>()
  private 底部内容 = 创建元素('div', { className: 'pane-body' })
  private 右侧面板 = new 写作右侧演化面板组件()
  private 右侧区 = 创建元素('aside', { className: 'right-sidebar' })
  private 设置遮罩 = 创建元素('div', { className: 'settings-mask' })

  public constructor() {
    super()
    this.生成按钮 = new 普通按钮({
      文本: '生成初始命题',
      点击处理函数: async (): Promise<void> => await this.生成初始命题(),
    })
    for (let 控件 of [this.温度输入, this.TopP输入, this.MaxTokens输入, this.需求输入]) {
      控件.oninput = (): void => this.保存偏好()
    }
    this.AI选择框.onchange = (): void => {
      this.更新模型标签()
      this.保存偏好()
    }
    this.思考强度选择.onchange = (): void => this.保存偏好()

    this.文件树按钮.onclick = (): void => {
      this.显示文件树 = this.显示文件树 === false
      this.刷新面板显隐()
    }
    this.设置按钮.onclick = (): void => {
      this.显示设置 = this.显示设置 === false
      this.刷新面板显隐()
    }
    this.新建按钮.onclick = (): void => {
      this.显示新建框 = this.显示新建框 === false
      this.刷新面板显隐()
    }

    this.代码编辑器.监听发出事件('数组变更', (e) => {
      this.数组已手动编辑 = true
      this.右侧面板.设置块数(e.detail.items.length)
      this.渲染正文预览()
    })
    this.右侧面板.监听发出事件('触发演化', (e) => {
      void this.执行演化(e.detail)
    })
  }

  protected override async 当加载时(): Promise<void> {
    初始化全屏宿主样式(this.style)
    this.恢复本地输入()

    let 顶栏 = 创建调试顶栏(this.模型标签)
    let 活动栏 = 创建活动栏(this.文件树按钮, this.设置按钮)

    this.新建区.replaceChildren(this.需求输入, this.生成按钮)
    组装文件树面板(this.文件树区, this.新建按钮, this.新建区, this.文件树容器)

    let 底部Tab栏 = 创建底部Tab栏(this.底部Tab按钮们, (视图) => {
      this.底部Tab = 视图
      this.渲染底部()
    })
    this.右侧区.replaceChildren(this.右侧面板)
    this.构建设置浮层()
    this.右键菜单.dataset['hidden'] = 'true'
    this.shadow.addEventListener('click', () => {
      this.右键菜单.dataset['hidden'] = 'true'
    })
    let 工作台 = 组装工作台主区({
      文件树区: this.文件树区,
      代码编辑器: this.代码编辑器,
      预览区: this.预览区,
      预览内容: this.预览内容,
      底部区: this.底部区,
      底部Tab栏,
      底部内容: this.底部内容,
      右侧区: this.右侧区,
      活动栏,
    })
    this.shadow.replaceChildren(
      创建元素('style', { textContent: 调试页面样式 }),
      创建元素('div', { className: 'root', children: [顶栏, 工作台, this.设置遮罩, this.右键菜单] }),
    )

    this.刷新面板显隐()
    this.渲染文件树()
    this.渲染底部()

    await this.初始化数据()
    void 连接调试实时频道({
      信号: this.渲染信号,
      是重连: false,
      收到动态: (动态): void => this.收到动态(动态),
      重连刷新: async (): Promise<void> => await this.初始化数据(),
    })
  }

  private 构建设置浮层(): void {
    let 弹窗 = 创建设置浮层内容({
      AI选择框: this.AI选择框,
      温度输入: this.温度输入,
      TopP输入: this.TopP输入,
      MaxTokens输入: this.MaxTokens输入,
      思考强度选择: this.思考强度选择,
      关闭: (): void => {
        this.显示设置 = false
        this.刷新面板显隐()
      },
    })
    this.设置遮罩.onclick = (): void => {
      this.显示设置 = false
      this.刷新面板显隐()
    }
    this.设置遮罩.replaceChildren(弹窗)
  }

  private 刷新面板显隐(): void {
    this.文件树按钮.dataset['active'] = String(this.显示文件树)
    this.设置按钮.dataset['active'] = String(this.显示设置)
    this.文件树区.dataset['hidden'] = String(this.显示文件树 === false)
    this.新建区.dataset['hidden'] = String(this.显示新建框 === false)
    this.设置遮罩.dataset['hidden'] = String(this.显示设置 === false)
  }

  private 恢复本地输入(): void {
    this.温度输入.value = this.偏好.temperature ?? ''
    this.TopP输入.value = this.偏好.topP ?? ''
    this.MaxTokens输入.value = this.偏好.maxTokens ?? ''
    this.思考强度选择.value = this.偏好.reasoningEffort ?? ''
    this.需求输入.value = this.偏好.request ?? ''
  }

  private 保存偏好(): void {
    let 强度 = this.思考强度选择.value
    let 有效强度: 本地偏好['reasoningEffort'] = 强度 === 'low' || 强度 === 'medium' || 强度 === 'high' ? 强度 : ''
    this.偏好 = {
      ...(this.AI选择框.value !== ''
        ? { aiId: this.AI选择框.value }
        : this.偏好.aiId !== undefined
          ? { aiId: this.偏好.aiId }
          : {}),
      temperature: this.温度输入.value,
      topP: this.TopP输入.value,
      maxTokens: this.MaxTokens输入.value,
      reasoningEffort: 有效强度,
      request: this.需求输入.value,
    }
    写入本地偏好(this.偏好)
  }

  private 更新模型标签(): void {
    let 当前 = this.AI列表.find((项) => 项.id === this.AI选择框.value)
    this.模型标签.dataset['error'] = 'false'
    this.模型标签.textContent = 当前 === undefined ? '未检测到 AI 配置' : `${当前.model} · ${当前.baseUrl}`
  }

  private async 初始化数据(): Promise<void> {
    let 结果 = await API管理器.请求postJson('/api/project/writing-debug/list', {})
    if (结果.status !== 'success') {
      this.模型标签.dataset['error'] = 'true'
      this.模型标签.textContent = 结果.data
      return
    }
    this.AI列表 = 结果.data.ais
    this.AI选择框.replaceChildren(
      ...this.AI列表.map((项) => 创建元素('option', { value: 项.id, textContent: `${项.id} (${项.model})` })),
    )
    if (this.偏好.aiId !== undefined && this.AI列表.some((项) => 项.id === this.偏好.aiId)) {
      this.AI选择框.value = this.偏好.aiId
    }
    this.更新模型标签()
    this.任务列表 = 结果.data.tasks
    this.渲染文件树()
    if (this.当前任务id === null && this.任务列表[0] !== undefined) {
      await this.打开任务(this.任务列表[0].id)
    }
  }

  private 读取请求前提(空需求提示: string): { 需求: string; 模型参数: ReturnType<typeof 解析调试模型参数> } | null {
    let 需求 = (this.任务列表.find((项) => 项.id === this.当前任务id)?.request ?? this.需求输入.value).trim()
    if (需求 === '') {
      错误提示(空需求提示)
      return null
    }
    let 模型参数 = this.安全读取模型参数()
    return 模型参数 === null ? null : { 需求, 模型参数 }
  }

  private async 生成初始命题(): Promise<void> {
    if (this.正在生成命题 === true) return
    let 需求 = this.需求输入.value.trim()
    if (需求 === '') {
      错误提示('请先输入写作要求')
      return
    }
    let 模型参数 = this.安全读取模型参数()
    if (模型参数 === null) return

    this.正在生成命题 = true
    this.生成按钮.设置禁用(true)
    this.生成按钮.设置文本('生成中...')
    try {
      let 结果 = await API管理器.请求postJson('/api/project/writing-debug/start', {
        aiId: this.AI选择框.value,
        modelParams: 模型参数,
        request: 需求,
        existingText: null,
        theories: {},
      })
      if (结果.status !== 'success') {
        错误提示(结果.data)
        return
      }
      this.当前任务id = 结果.data.task.id
      this.展开任务表.add(结果.data.task.id)
      this.任务列表 = [取写作任务摘要(结果.data.task), ...this.任务列表.filter((项) => 项.id !== 结果.data.task.id)]
      this.显示新建框 = false
      this.刷新面板显隐()
      this.渲染文件树()
      信息提示('已启动初始命题生成')
    } finally {
      this.正在生成命题 = false
      this.生成按钮.设置禁用(false)
      this.生成按钮.设置文本('生成初始命题')
    }
  }

  private async 执行演化(详情: 演化触发详情): Promise<void> {
    if (this.代码编辑器.校验当前代码合法() === false) {
      错误提示('编辑器里的 JSON 数组格式有误，请先修正')
      return
    }
    let 数组 = this.代码编辑器.获取数组()
    if (数组.length === 0) {
      错误提示('当前数组为空')
      return
    }
    let 前提 = this.读取请求前提('请先选择或新建一个任务')
    if (前提 === null) return

    this.右侧面板.设置演化中(true)
    try {
      let 结果 = await API管理器.请求postJson('/api/project/writing-debug/iterate', {
        taskId: this.当前任务id,
        parentSnapshotId: this.当前快照id,
        aiId: this.AI选择框.value,
        modelParams: 前提.模型参数,
        request: 前提.需求,
        items: 数组,
        targetIndex: 详情.targetIndex,
        mode: 详情.mode,
        theoryHint: 详情.theoryHint,
        instruction: 详情.instruction,
      })
      if (结果.status !== 'success') {
        错误提示(结果.data)
        return
      }
      if (this.当前任务id !== null) {
        let 已有 = this.任务快照表.get(this.当前任务id) ?? []
        let 范围 = 详情.targetIndex === null ? '' : ` · 第${String(详情.targetIndex + 1)}块`
        let 新快照: 演化快照 = {
          id: 结果.data.snapshotId ?? `snap_${String(已有.length + 1)}_${String(Date.now())}`,
          parentId: this.当前快照id,
          标签: `${详情.mode}${范围}`,
          时间: new Date().toLocaleTimeString(),
          items: 结果.data.items,
          text: 结果.data.text,
          prompt: 结果.data.prompt,
          rawReply: 结果.data.rawReply,
        }
        this.任务快照表.set(this.当前任务id, [...已有, 新快照])
        this.展开任务表.add(this.当前任务id)
        this.打开快照(this.当前任务id, 新快照.id)
      }
      信息提示(`${详情.mode}完成`)
    } finally {
      this.右侧面板.设置演化中(false)
    }
  }

  private 安全读取模型参数(): ReturnType<typeof 解析调试模型参数> | null {
    try {
      return 解析调试模型参数({
        temperature: this.温度输入.value,
        topP: this.TopP输入.value,
        maxTokens: this.MaxTokens输入.value,
        reasoningEffort: this.思考强度选择.value,
      })
    } catch (错误) {
      错误提示(错误 instanceof Error ? 错误.message : String(错误))
      return null
    }
  }

  private async 打开任务(任务id: string): Promise<void> {
    this.当前任务id = 任务id
    if (this.展开任务表.has(任务id)) {
      this.展开任务表.delete(任务id)
      this.渲染文件树()
      return
    }
    this.展开任务表.add(任务id)
    if (this.任务快照表.has(任务id) === false) {
      let 结果 = await API管理器.请求postJson('/api/project/writing-debug/get', { taskId: 任务id })
      if (结果.status === 'success') {
        let 快照列表 = 提取任务快照列表(结果.data.task, 结果.data.messages)
        if (快照列表.length > 0) this.任务快照表.set(结果.data.task.id, 快照列表)
      }
    }
    let 快照们 = this.任务快照表.get(任务id) ?? []
    let 最后一个 = 快照们[快照们.length - 1]
    if (最后一个 !== undefined) {
      this.打开快照(任务id, 最后一个.id)
    } else {
      this.渲染文件树()
    }
  }

  private 打开快照(任务id: string, 快照id: string): void {
    let 快照 = (this.任务快照表.get(任务id) ?? []).find((项) => 项.id === 快照id)
    if (快照 === undefined) return
    this.当前任务id = 任务id
    this.当前快照id = 快照id
    this.数组已手动编辑 = false
    let 任务标题 = this.任务列表.find((t) => t.id === 任务id)?.request ?? '未命名'
    this.代码编辑器.设置内容(`${任务标题.slice(0, 18)} / ${快照.标签}.json`, 快照.items)
    this.右侧面板.设置块数(快照.items.length)
    this.渲染文件树()
    this.渲染正文预览()
    this.渲染底部()
  }

  private 收到动态(动态: 写作动态): void {
    this.任务列表 = [取写作任务摘要(动态.task), ...this.任务列表.filter((项) => 项.id !== 动态.task.id)]
    if (动态.task.status === '成功' && 动态.newMessages.length > 0) {
      let 新增快照 = 提取任务快照列表(动态.task, 动态.newMessages)
      if (新增快照.length > 0) {
        let 已有 = this.任务快照表.get(动态.task.id) ?? []
        let 已有id = new Set(已有.map((s) => s.id))
        let 未收录 = 新增快照.filter((s) => 已有id.has(s.id) === false)
        if (未收录.length > 0) {
          this.任务快照表.set(动态.task.id, [...已有, ...未收录])
          this.展开任务表.add(动态.task.id)
          let 最新 = 未收录[未收录.length - 1]
          if (最新 !== undefined && (动态.task.id === this.当前任务id || this.当前任务id === null)) {
            this.打开快照(动态.task.id, 最新.id)
          }
        }
      }
    } else if (动态.task.id === this.当前任务id && 动态.task.status === '失败' && 动态.task.error !== null) {
      错误提示(动态.task.error)
    }
    this.渲染文件树()
  }

  private 渲染文件树(): void {
    this.文件树容器.replaceChildren(
      ...this.任务列表.map((任务) =>
        创建文件树文件夹节点({
          任务,
          展开: this.展开任务表.has(任务.id),
          快照们: this.任务快照表.get(任务.id) ?? [],
          选中任务: 任务.id === this.当前任务id,
          当前快照id: this.当前快照id,
          折叠快照表: this.折叠快照表,
          多选节点表: this.多选节点表,
          点击任务: (事件): void => this.处理树节点点击(`task:${任务.id}`, 事件, () => void this.打开任务(任务.id)),
          点击快照: (快照id, 事件): void =>
            this.处理树节点点击(`snap:${任务.id}:${快照id}`, 事件, () => this.打开快照(任务.id, 快照id)),
          切换快照折叠: (快照id): void => {
            if (this.折叠快照表.has(快照id)) this.折叠快照表.delete(快照id)
            else this.折叠快照表.add(快照id)
            this.渲染文件树()
          },
          右键节点: (键, 事件): void => this.打开右键菜单(键, 事件),
        }),
      ),
    )
  }

  private 处理树节点点击(键: string, 事件: MouseEvent, 默认打开: () => void): void {
    this.右键菜单.dataset['hidden'] = 'true'
    let 结果 = 计算点击后多选({
      键,
      事件,
      多选节点表: this.多选节点表,
      锚点: this.多选锚点键,
      可见键: (): string[] => 收集可见树节点键(this.任务列表, this.展开任务表, this.任务快照表, this.折叠快照表),
    })
    this.多选锚点键 = 结果.锚点
    if (结果.需要打开 === true) 默认打开()
    else this.渲染文件树()
  }

  private 打开右键菜单(键: string, 事件: MouseEvent): void {
    事件.preventDefault()
    事件.stopPropagation()
    if (this.多选节点表.has(键) === false) {
      this.多选节点表 = new Set([键])
      this.多选锚点键 = 键
      this.渲染文件树()
    }
    let 节点id = 键.startsWith('task:') ? 键.slice(5) : (键.split(':')[2] ?? 键)
    展示树右键菜单(
      this.右键菜单,
      事件,
      this.多选节点表.size,
      () => {
        void navigator.clipboard.writeText(节点id).then(() => 信息提示(`已复制 ID：${节点id}`))
      },
      () => void this.批量删除选中(),
    )
  }

  private async 批量删除选中(): Promise<void> {
    if (this.多选节点表.size === 0) return
    if ((await 显示确认对话框(`确定删除选中的 ${String(this.多选节点表.size)} 项吗？`)) === false) return
    await 执行批量删除节点({
      选中键: this.多选节点表,
      移除任务: (tid): void => {
        this.任务列表 = this.任务列表.filter((t) => t.id !== tid)
        this.任务快照表.delete(tid)
        if (this.当前任务id === tid) {
          this.当前任务id = null
          this.当前快照id = null
        }
      },
      刷新任务: async (tid): Promise<void> => {
        let res = await API管理器.请求postJson('/api/project/writing-debug/get', { taskId: tid })
        if (res.status === 'success') this.任务快照表.set(tid, 提取任务快照列表(res.data.task, res.data.messages))
      },
      报错: (msg): void => 错误提示(msg),
    })
    this.多选节点表.clear()
    this.渲染文件树()
    this.渲染正文预览()
    this.渲染底部()
    信息提示('删除完成')
  }

  private 渲染正文预览(): void {
    let 快照们 = this.当前任务id === null ? [] : (this.任务快照表.get(this.当前任务id) ?? [])
    let 当前快照 = 快照们.find((项) => 项.id === this.当前快照id)
    this.预览内容.textContent = 格式化预览文本(
      当前快照,
      this.数组已手动编辑,
      拍平数组为预览,
      this.代码编辑器.获取数组(),
    )
  }

  private 渲染底部(): void {
    let 快照们 = this.当前任务id === null ? [] : (this.任务快照表.get(this.当前任务id) ?? [])
    let 当前快照 = 快照们.find((项) => 项.id === this.当前快照id)
    渲染底栏面板内容(this.底部Tab, this.底部Tab按钮们, this.底部内容, 当前快照)
  }
}
