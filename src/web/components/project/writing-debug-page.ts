import { type 写作任务摘要, type 写作任务类型, type 写作动态 } from '../../../model/writing/task/writing-task-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 写作代码编辑器组件 } from './writing-code-editor'
import {
  处理调试动态消息,
  执行单步演化操作,
  执行批量删除操作,
  执行生成初始命题操作,
  执行自动演化操作,
  读取演化前置参数,
} from './writing-debug-actions'
import { 渲染快照正文预览 } from './writing-debug-bottom'
import {
  写入本地偏好,
  创建底部Tab栏,
  创建思考强度选择框,
  创建活动栏,
  创建设置浮层内容,
  创建调试顶栏,
  初始化全屏宿主样式,
  渲染底栏面板内容,
  解析调试模型参数,
  读取本地偏好,
  调试页面样式,
  连接调试实时频道,
  type 任务元数据,
  type 底部视图,
  type 演化快照,
} from './writing-debug-config'
import {
  加载任务快照,
  同步面板显隐,
  处理打开右键菜单,
  处理树点击事件,
  恢复偏好到控件,
  更新模型徽章,
  构造本地偏好,
  渲染调试任务树,
  组装工作台主区,
  组装文件树面板,
  计算父子对比数据,
} from './writing-debug-panels'
import { 写作对比视图组件 } from './writing-diff-viewer'
import { 写作右侧演化面板组件, type 演化触发详情, type 自动演化触发详情 } from './writing-right-panel'

export class 写作调试页面组件 extends 组件基类<{}, {}> {
  static {
    this.注册组件('lsby-writing-debug-page', this)
  }

  private 任务列表: 写作任务摘要[] = []
  private 任务快照表 = new Map<string, 演化快照[]>()
  private 任务提示词表 = new Map<string, string>()
  private 任务元信息表 = new Map<string, 任务元数据 | null>()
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
  private 对比模式 = false
  private 底部Tab: 底部视图 = '操作会话'

  private 模型标签 = 创建元素('span', { className: 'model-badge', textContent: '正在加载 AI 配置' })
  private AI选择框 = 创建元素('select')
  private 温度输入 = 创建元素('input', { type: 'number', step: '0.1', min: '0', max: '2', placeholder: '默认' })
  private TopP输入 = 创建元素('input', { type: 'number', step: '0.05', min: '0', max: '1', placeholder: '默认' })
  private MaxTokens输入 = 创建元素('input', { type: 'number', step: '100', min: '1', placeholder: '默认' })
  private 思考强度选择 = 创建思考强度选择框()

  private 文件树按钮 = 创建元素('button', { type: 'button', className: 'act-btn', textContent: '文件' })
  private 设置按钮 = 创建元素('button', { type: 'button', className: 'act-btn', textContent: '设置' })
  private 新建按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '新建' })
  private 任务类型选择 = 创建元素('select', {
    children: (['新写', '重写', '修改'] as const).map((t) => 创建元素('option', { value: t, textContent: t })),
  })
  private 需求输入 = 创建元素('textarea', { rows: 3, placeholder: '输入用户需求' })
  private 附加文本输入 = 创建元素('textarea', { rows: 4, placeholder: '粘贴需要重写或修改的附加文本' })
  private 生成按钮: 普通按钮
  private 新建区 = 创建元素('div', { className: 'new-task-box' })
  private 文件树容器 = 创建元素('div', { className: 'tree-list' })
  private 文件树区 = 创建元素('aside', { className: 'explorer-pane' })

  private 代码编辑器 = new 写作代码编辑器组件()
  private 正常编辑区 = 创建元素('div')
  private 对比按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '对比父版本' })
  private 对比视图 = new 写作对比视图组件()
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
      更新模型徽章(this.模型标签, this.AI列表, this.AI选择框.value)
      this.保存偏好()
    }
    this.思考强度选择.onchange = (): void => this.保存偏好()
    this.附加文本输入.style.display = 'none'
    this.任务类型选择.onchange = (): void => {
      this.附加文本输入.style.display = this.任务类型选择.value === '新写' ? 'none' : 'block'
    }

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

    this.代码编辑器.监听发出事件('数组变更', () => {
      this.数组已手动编辑 = true
      this.渲染正文预览()
    })
    this.对比按钮.onclick = (): void => this.切换对比模式(true)
    this.对比视图.监听发出事件('关闭对比', () => this.切换对比模式(false))
    this.右侧面板.监听发出事件('触发演化', (e) => void this.执行演化(e.detail))
    this.右侧面板.监听发出事件('触发自动演化', (e) => void this.执行自动演化(e.detail))
  }

  protected override async 当加载时(): Promise<void> {
    初始化全屏宿主样式(this.style)
    恢复偏好到控件(this.偏好, {
      温度输入: this.温度输入,
      TopP输入: this.TopP输入,
      MaxTokens输入: this.MaxTokens输入,
      思考强度选择: this.思考强度选择,
      需求输入: this.需求输入,
    })

    let 顶栏 = 创建调试顶栏(this.模型标签)
    let 活动栏 = 创建活动栏(this.文件树按钮, this.设置按钮)

    this.新建区.replaceChildren(this.任务类型选择, this.需求输入, this.附加文本输入, this.生成按钮)
    组装文件树面板(this.文件树区, this.新建按钮, this.新建区, this.文件树容器)

    let 底部Tab栏 = 创建底部Tab栏(this.底部Tab按钮们, (视图) => {
      this.底部Tab = 视图
      this.渲染底部()
    })
    this.右侧区.replaceChildren(this.右侧面板)
    let 关闭设置 = (): void => {
      this.显示设置 = false
      this.刷新面板显隐()
    }
    this.设置遮罩.onclick = 关闭设置
    this.设置遮罩.replaceChildren(
      创建设置浮层内容({
        AI选择框: this.AI选择框,
        温度输入: this.温度输入,
        TopP输入: this.TopP输入,
        MaxTokens输入: this.MaxTokens输入,
        思考强度选择: this.思考强度选择,
        关闭: 关闭设置,
      }),
    )
    this.右键菜单.dataset['hidden'] = 'true'
    this.shadow.addEventListener('click', () => {
      this.右键菜单.dataset['hidden'] = 'true'
    })
    let 工作台 = 组装工作台主区({
      文件树区: this.文件树区,
      正常编辑区: this.正常编辑区,
      代码编辑器: this.代码编辑器,
      预览区: this.预览区,
      预览内容: this.预览内容,
      对比按钮: this.对比按钮,
      对比视图: this.对比视图,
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
    let 信号 = this.渲染信号
    let 收到动态 = (动态: 写作动态): void => this.收到动态(动态)
    void 连接调试实时频道({ 信号, 是重连: false, 收到动态, 重连刷新: async () => await this.初始化数据() })
  }

  private 刷新面板显隐(): void {
    同步面板显隐({
      显示文件树: this.显示文件树,
      显示设置: this.显示设置,
      显示新建框: this.显示新建框,
      文件树按钮: this.文件树按钮,
      设置按钮: this.设置按钮,
      文件树区: this.文件树区,
      新建区: this.新建区,
      设置遮罩: this.设置遮罩,
    })
  }

  private 保存偏好(): void {
    this.偏好 = 构造本地偏好({
      aiId: this.AI选择框.value,
      旧aiId: this.偏好.aiId,
      temperature: this.温度输入.value,
      topP: this.TopP输入.value,
      maxTokens: this.MaxTokens输入.value,
      reasoningEffort: this.思考强度选择.value,
      request: this.需求输入.value,
    })
    写入本地偏好(this.偏好)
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
    更新模型徽章(this.模型标签, this.AI列表, this.AI选择框.value)
    this.任务列表 = 结果.data.tasks
    this.渲染文件树()
    if (this.当前任务id === null && this.任务列表[0] !== undefined) await this.打开任务(this.任务列表[0].id, '末节点')
  }

  private async 生成初始命题(): Promise<void> {
    if (this.正在生成命题 === true) return
    let 需求 = this.需求输入.value.trim()
    let 类型值 = this.任务类型选择.value
    let taskType: 写作任务类型 = 类型值 === '重写' || 类型值 === '修改' ? 类型值 : '新写'
    let 附加 = this.附加文本输入.value.trim()
    if (taskType !== '新写' && 附加 === '') return 错误提示(`${taskType}模式请先填写附加文本`)
    let 模型参数 = 需求 === '' ? (错误提示('请先输入用户需求'), null) : this.安全读取模型参数()
    if (模型参数 === null) return
    this.正在生成命题 = true
    try {
      await 执行生成初始命题操作({
        taskType,
        需求,
        附加文本: taskType === '新写' ? null : 附加,
        aiId: this.AI选择框.value,
        模型参数,
        生成按钮: this.生成按钮,
        完成时: (摘要): void => {
          this.当前任务id = 摘要.id
          this.展开任务表.add(摘要.id)
          this.显示新建框 = false
          this.任务列表 = [摘要, ...this.任务列表.filter((项) => 项.id !== 摘要.id)]
          this.刷新面板显隐()
          this.渲染文件树()
        },
      })
    } finally {
      this.正在生成命题 = false
    }
  }

  private 读取演化前提(): ReturnType<typeof 读取演化前置参数> {
    return 读取演化前置参数({
      代码编辑器: this.代码编辑器,
      当前任务id: this.当前任务id,
      任务列表: this.任务列表,
      需求输入: this.需求输入,
      安全读取模型参数: (): ReturnType<typeof 解析调试模型参数> | null => this.安全读取模型参数(),
    })
  }

  private async 执行演化(详情: 演化触发详情): Promise<void> {
    let 前置 = this.读取演化前提()
    if (前置 === null) return
    await 执行单步演化操作({
      详情,
      前置,
      当前任务id: this.当前任务id,
      当前快照id: this.当前快照id,
      aiId: this.AI选择框.value,
      右侧面板: this.右侧面板,
      任务快照表: this.任务快照表,
      折叠快照表: this.折叠快照表,
      展开任务表: this.展开任务表,
      打开快照: (tid, sid): void => this.打开快照(tid, sid),
    })
  }

  private async 执行自动演化(详情: 自动演化触发详情): Promise<void> {
    let 前置 = this.读取演化前提()
    if (前置 === null) return
    await 执行自动演化操作({
      详情,
      前置,
      当前任务id: this.当前任务id,
      当前快照id: this.当前快照id,
      aiId: this.AI选择框.value,
      右侧面板: this.右侧面板,
      刷新任务与树: async (tid): Promise<void> => {
        await 加载任务快照(tid, this.任务快照表)
        this.渲染文件树()
      },
      打开快照: (tid, sid): void => this.打开快照(tid, sid),
    })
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

  private 刷新主视图(): void {
    this.渲染文件树()
    this.渲染正文预览()
    this.渲染底部()
  }

  private async 打开任务(任务id: string, 模式: '选中' | '折叠' | '末节点' = '选中'): Promise<void> {
    if (模式 === '折叠') {
      if (this.展开任务表.has(任务id)) {
        this.展开任务表.delete(任务id)
        this.渲染文件树()
        return
      }
      this.展开任务表.add(任务id)
      await 加载任务快照(任务id, this.任务快照表, this.任务提示词表, this.任务元信息表)
      this.渲染文件树()
      return
    }
    this.当前任务id = 任务id
    this.当前快照id = null
    this.数组已手动编辑 = false
    if (this.对比模式) this.切换对比模式(false)
    this.正常编辑区.dataset['mode'] = 'task'
    this.对比按钮.style.display = 'none'
    this.展开任务表.add(任务id)
    this.刷新主视图()
    let 最后一个 = await 加载任务快照(任务id, this.任务快照表, this.任务提示词表, this.任务元信息表)
    if (模式 === '末节点' && 最后一个 !== undefined) this.打开快照(任务id, 最后一个.id)
    else this.刷新主视图()
  }

  private 切换对比模式(开启: boolean): void {
    let 快照们 = this.当前任务id === null ? [] : (this.任务快照表.get(this.当前任务id) ?? [])
    let 对比数据 = 开启
      ? 计算父子对比数据(快照们, this.当前快照id, this.代码编辑器.获取数组(), this.数组已手动编辑)
      : null
    if (开启 && 对比数据 === null) {
      错误提示('当前快照没有父版本可供对比')
      return
    }
    this.对比模式 = 对比数据 !== null
    this.正常编辑区.style.display = this.对比模式 ? 'none' : 'flex'
    this.正常编辑区.dataset['mode'] = this.当前快照id === null ? 'task' : 'snapshot'
    this.对比视图.style.display = this.对比模式 ? 'block' : 'none'
    if (对比数据 !== null) this.对比视图.设置对比数据(对比数据)
  }

  private 打开快照(任务id: string, 快照id: string): void {
    let 快照 = (this.任务快照表.get(任务id) ?? []).find((项) => 项.id === 快照id)
    if (快照 === undefined) return
    this.当前任务id = 任务id
    this.当前快照id = 快照id
    this.正常编辑区.dataset['mode'] = 'snapshot'
    this.数组已手动编辑 = false
    let 键 = `snap:${任务id}:${快照id}`
    this.多选节点表 = new Set([键])
    this.多选锚点键 = 键
    let 任务标题 = this.任务列表.find((t) => t.id === 任务id)?.request ?? '未命名'
    this.对比按钮.style.display = 快照.parentId !== null ? 'inline-block' : 'none'
    this.代码编辑器.设置内容(`${任务标题.slice(0, 18)} / ${快照.标签}`, 快照.items)
    if (this.对比模式) this.切换对比模式(快照.parentId !== null)
    this.刷新主视图()
  }

  private 收到动态(动态: 写作动态): void {
    for (let m of 动态.newMessages) {
      if (m.说明 === '自动推演日志') this.右侧面板.追加自动推演日志(m.内容, m.时间)
    }
    处理调试动态消息({
      动态,
      任务快照表: this.任务快照表,
      展开任务表: this.展开任务表,
      折叠快照表: this.折叠快照表,
      当前任务id: this.当前任务id,
      任务列表: this.任务列表,
      打开快照: (tid, sid): void => this.打开快照(tid, sid),
      删除任务: (tid): void => {
        this.任务列表 = this.任务列表.filter((项) => 项.id !== tid)
        this.任务快照表.delete(tid)
        if (this.当前任务id === tid) {
          this.当前任务id = null
          this.当前快照id = null
          this.刷新主视图()
        } else this.渲染文件树()
      },
      更新任务列表: (列表): void => {
        this.任务列表 = 列表
      },
      渲染文件树: (): void => this.渲染文件树(),
      渲染底部: (): void => this.渲染底部(),
      报错: (msg): void => 错误提示(msg),
    })
  }

  private 渲染文件树(): void {
    渲染调试任务树({
      容器: this.文件树容器,
      任务列表: this.任务列表,
      展开任务表: this.展开任务表,
      任务快照表: this.任务快照表,
      当前任务id: this.当前任务id,
      当前快照id: this.当前快照id,
      折叠快照表: this.折叠快照表,
      多选节点表: this.多选节点表,
      处理点击: (键, 事件, 默认打开): void => this.处理树节点点击(键, 事件, 默认打开),
      打开任务: (tid, 模式): void => void this.打开任务(tid, 模式),
      打开快照: (tid, sid): void => this.打开快照(tid, sid),
      右键节点: (键, 事件): void => this.打开右键菜单(键, 事件),
      重绘: (): void => this.渲染文件树(),
    })
  }

  private 处理树节点点击(键: string, 事件: MouseEvent, 默认打开: () => void): void {
    this.多选锚点键 = 处理树点击事件({
      键,
      事件,
      菜单: this.右键菜单,
      多选节点表: this.多选节点表,
      锚点: this.多选锚点键,
      任务列表: this.任务列表,
      展开任务表: this.展开任务表,
      任务快照表: this.任务快照表,
      折叠快照表: this.折叠快照表,
      默认打开,
      重绘: (): void => this.渲染文件树(),
    })
  }

  private 打开右键菜单(键: string, 事件: MouseEvent): void {
    处理打开右键菜单({
      键,
      事件,
      多选节点表: this.多选节点表,
      菜单: this.右键菜单,
      更新选中: (锚点): void => {
        this.多选锚点键 = 锚点
        this.渲染文件树()
      },
      触发删除: (): void =>
        void 执行批量删除操作({
          多选节点表: this.多选节点表,
          任务列表: this.任务列表,
          任务快照表: this.任务快照表,
          当前任务id: this.当前任务id,
          清除当前选中: (): void => {
            this.当前任务id = null
            this.当前快照id = null
          },
          更新任务列表: (列表): void => {
            this.任务列表 = 列表
          },
          完成后: (): void => this.刷新主视图(),
        }),
    })
  }

  private 渲染正文预览(): void {
    let 快照们 = this.当前任务id === null ? [] : (this.任务快照表.get(this.当前任务id) ?? [])
    let 当前快照 = 快照们.find((项) => 项.id === this.当前快照id)
    let 当前任务 = this.任务列表.find((项) => 项.id === this.当前任务id)
    let 提示词 = 当前任务 === undefined ? undefined : this.任务提示词表.get(当前任务.id)
    渲染快照正文预览(this.预览内容, 当前快照, this.数组已手动编辑, this.代码编辑器.获取数组(), 当前任务, 提示词)
  }

  private 渲染底部(): void {
    let 快照们 = this.当前任务id === null ? [] : (this.任务快照表.get(this.当前任务id) ?? [])
    let 当前快照 = 快照们.find((项) => 项.id === this.当前快照id)
    let 当前任务 = this.任务列表.find((项) => 项.id === this.当前任务id)
    let 跳转 = (sid: string): void => (this.当前任务id === null ? undefined : void this.打开快照(this.当前任务id, sid))
    let 元数据 = 当前任务 === undefined ? undefined : this.任务元信息表.get(当前任务.id)
    渲染底栏面板内容(this.底部Tab, this.底部Tab按钮们, this.底部内容, 当前快照, 快照们, 跳转, 当前任务, 元数据)
  }
}
