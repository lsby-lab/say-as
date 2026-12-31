import type { 写作任务摘要 } from '../../../model/writing/task/writing-task-contract'
import { API管理器 } from '../../global/manager/api-manager'
import { 信息提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 滚动容器 } from '../general/base/scroll-container'
import {
  展示树右键菜单,
  提取任务快照列表,
  收集可见树节点键,
  绑定工作台拖拽,
  计算点击后多选,
  type 本地偏好,
  type 演化快照,
  type 演化数组项,
} from './writing-debug-config'
import type { 对比数据 } from './writing-diff-viewer'

export function 处理树点击事件(选项: {
  键: string
  事件: MouseEvent
  菜单: HTMLElement
  多选节点表: Set<string>
  锚点: string | null
  任务列表: readonly 写作任务摘要[]
  展开任务表: ReadonlySet<string>
  任务快照表: ReadonlyMap<string, readonly 演化快照[]>
  折叠快照表: ReadonlySet<string>
  默认打开: () => void
  重绘: () => void
}): string {
  选项.菜单.dataset['hidden'] = 'true'
  let 结果 = 计算点击后多选({
    键: 选项.键,
    事件: 选项.事件,
    多选节点表: 选项.多选节点表,
    锚点: 选项.锚点,
    可见键: (): string[] => 收集可见树节点键(选项.任务列表, 选项.展开任务表, 选项.任务快照表, 选项.折叠快照表),
  })
  if (结果.需要打开 === true) 选项.默认打开()
  else 选项.重绘()
  return 结果.锚点
}

export function 处理打开右键菜单(选项: {
  键: string
  事件: MouseEvent
  多选节点表: Set<string>
  菜单: HTMLElement
  更新选中: (锚点: string) => void
  触发删除: () => void
}): void {
  选项.事件.preventDefault()
  选项.事件.stopPropagation()
  if (选项.多选节点表.has(选项.键) === false) {
    选项.多选节点表.clear()
    选项.多选节点表.add(选项.键)
    选项.更新选中(选项.键)
  }
  let 节点id = 选项.键.startsWith('task:') ? 选项.键.slice(5) : (选项.键.split(':')[2] ?? 选项.键)
  展示树右键菜单(
    选项.菜单,
    选项.事件,
    选项.多选节点表.size,
    () => void navigator.clipboard.writeText(节点id).then(() => 信息提示(`已复制 ID：${节点id}`)),
    选项.触发删除,
  )
}

export async function 请求启动命题生成(选项: {
  aiId: string
  modelParams: { temperature?: number; topP?: number; maxTokens?: number; reasoningEffort?: 'low' | 'medium' | 'high' }
  request: string
}): Promise<写作任务摘要 | null> {
  let 结果 = await API管理器.请求postJson('/api/project/writing-debug/start', {
    aiId: 选项.aiId,
    modelParams: 选项.modelParams,
    request: 选项.request,
    existingText: null,
    theories: {},
  })
  if (结果.status !== 'success') {
    错误提示(结果.data)
    return null
  }
  信息提示('已启动初始命题生成')
  return {
    id: 结果.data.task.id,
    request: 结果.data.task.request,
    previousTaskId: 结果.data.task.previousTaskId,
    status: 结果.data.task.status,
    createdAt: 结果.data.task.createdAt,
    elapsedMs: 结果.data.task.elapsedMs,
  }
}

export async function 请求执行演化迭代(选项: {
  taskId: string | null
  parentSnapshotId: string | null
  aiId: string
  modelParams: { temperature?: number; topP?: number; maxTokens?: number; reasoningEffort?: 'low' | 'medium' | 'high' }
  request: string
  items: 演化数组项[]
  targetIndex: number | null
  mode: '瘦身分段' | '风格转译' | '抽签变体' | '拍平正文'
  theoryHint: string
  instruction: string
  已有数量: number
}): Promise<演化快照 | null> {
  let 结果 = await API管理器.请求postJson('/api/project/writing-debug/iterate', {
    taskId: 选项.taskId,
    parentSnapshotId: 选项.parentSnapshotId,
    aiId: 选项.aiId,
    modelParams: 选项.modelParams,
    request: 选项.request,
    items: 选项.items,
    targetIndex: 选项.targetIndex,
    mode: 选项.mode,
    theoryHint: 选项.theoryHint,
    instruction: 选项.instruction,
  })
  if (结果.status !== 'success') {
    错误提示(结果.data)
    return null
  }
  信息提示(`${选项.mode}完成`)
  return 构造演化快照({
    id: 结果.data.snapshotId,
    序号: 选项.已有数量 + 1,
    parentId: 选项.parentSnapshotId,
    mode: 选项.mode,
    targetIndex: 选项.targetIndex,
    theoryHint: 选项.theoryHint,
    items: 结果.data.items,
    text: 结果.data.text,
    prompt: 结果.data.prompt,
    rawReply: 结果.data.rawReply,
  })
}

export async function 加载任务快照(任务id: string, 任务快照表: Map<string, 演化快照[]>): Promise<演化快照 | undefined> {
  if (任务快照表.has(任务id) === false) {
    let 结果 = await API管理器.请求postJson('/api/project/writing-debug/get', { taskId: 任务id })
    if (结果.status === 'success') {
      let 列表 = 提取任务快照列表(结果.data.task, 结果.data.messages)
      if (列表.length > 0) 任务快照表.set(结果.data.task.id, 列表)
    }
  }
  let 快照们 = 任务快照表.get(任务id) ?? []
  return 快照们[快照们.length - 1]
}

export function 构造演化快照(选项: {
  id: string | null
  序号: number
  parentId: string | null
  mode: string
  targetIndex: number | null
  theoryHint?: string
  items: 演化数组项[]
  text: string | null
  prompt: string
  rawReply: string
}): 演化快照 {
  let 范围 = 选项.targetIndex === null ? '全篇' : `第${String(选项.targetIndex + 1)}块`
  let 理论 = (选项.theoryHint ?? '').trim()
  let 说明 = 理论 === '' ? 范围 : `${范围} · ${理论}`
  return {
    id: 选项.id ?? `snap_${String(选项.序号)}_${String(Date.now())}`,
    parentId: 选项.parentId,
    标签: `${选项.mode} · ${说明}`,
    时间: new Date().toLocaleTimeString(),
    items: 选项.items,
    text: 选项.text,
    prompt: 选项.prompt,
    rawReply: 选项.rawReply,
  }
}

export function 合并任务动态快照(
  任务快照表: Map<string, 演化快照[]>,
  动态任务id: string,
  新增快照: readonly 演化快照[],
): 演化快照 | null {
  if (新增快照.length === 0) return null
  let 已有 = 任务快照表.get(动态任务id) ?? []
  let 已有id = new Set(已有.map((s) => s.id))
  let 未收录 = 新增快照
    .filter((s) => 已有id.has(s.id) === false && (已有.length === 0 || s.id !== `task_${动态任务id}`))
    .map((s) => {
      if (s.items.length > 0 || s.text === null) return s
      let 父 = 已有.find((p) => p.id === s.parentId) ?? 已有[已有.length - 1]
      return 父 === undefined ? s : { ...s, items: 父.items }
    })
  if (未收录.length === 0) return null
  任务快照表.set(动态任务id, [...已有, ...未收录])
  return 未收录[未收录.length - 1] ?? null
}

export function 计算父子对比数据(
  快照们: readonly 演化快照[],
  当前id: string | null,
  当前数组: readonly 演化数组项[],
  已手动编辑: boolean,
): 对比数据 | null {
  let 当前 = 快照们.find((项) => 项.id === 当前id)
  let 父级 = 当前?.parentId === null || 当前 === undefined ? undefined : 快照们.find((项) => 项.id === 当前.parentId)
  if (当前 === undefined || 父级 === undefined) return null
  return {
    父标题: 父级.标签,
    父数组: 父级.items,
    父正文: 父级.text,
    子标题: 当前.标签,
    子数组: 当前数组,
    子正文: 已手动编辑 ? null : 当前.text,
  }
}

export function 同步面板显隐(选项: {
  显示文件树: boolean
  显示设置: boolean
  显示新建框: boolean
  文件树按钮: HTMLElement
  设置按钮: HTMLElement
  文件树区: HTMLElement
  新建区: HTMLElement
  设置遮罩: HTMLElement
}): void {
  选项.文件树按钮.dataset['active'] = String(选项.显示文件树)
  选项.设置按钮.dataset['active'] = String(选项.显示设置)
  选项.文件树区.dataset['hidden'] = String(选项.显示文件树 === false)
  选项.新建区.dataset['hidden'] = String(选项.显示新建框 === false)
  选项.设置遮罩.dataset['hidden'] = String(选项.显示设置 === false)
}

export function 更新模型徽章(
  模型标签: HTMLElement,
  AI列表: readonly { id: string; model: string; baseUrl: string }[],
  当前aiId: string,
): void {
  let 当前 = AI列表.find((项) => 项.id === 当前aiId)
  模型标签.dataset['error'] = 'false'
  模型标签.textContent = 当前 === undefined ? '未检测到 AI 配置' : `${当前.model} · ${当前.baseUrl}`
}

export function 恢复偏好到控件(
  偏好: 本地偏好,
  控件: {
    温度输入: HTMLInputElement
    TopP输入: HTMLInputElement
    MaxTokens输入: HTMLInputElement
    思考强度选择: HTMLSelectElement
    需求输入: HTMLTextAreaElement
  },
): void {
  控件.温度输入.value = 偏好.temperature ?? ''
  控件.TopP输入.value = 偏好.topP ?? ''
  控件.MaxTokens输入.value = 偏好.maxTokens ?? ''
  控件.思考强度选择.value = 偏好.reasoningEffort ?? ''
  控件.需求输入.value = 偏好.request ?? ''
}

export function 构造本地偏好(输入: {
  aiId: string
  旧aiId: string | undefined
  temperature: string
  topP: string
  maxTokens: string
  reasoningEffort: string
  request: string
}): 本地偏好 {
  let 有效强度: 本地偏好['reasoningEffort'] =
    输入.reasoningEffort === 'low' || 输入.reasoningEffort === 'medium' || 输入.reasoningEffort === 'high'
      ? 输入.reasoningEffort
      : ''
  let aiId = 输入.aiId !== '' ? 输入.aiId : 输入.旧aiId
  return {
    ...(aiId !== undefined ? { aiId } : {}),
    temperature: 输入.temperature,
    topP: 输入.topP,
    maxTokens: 输入.maxTokens,
    reasoningEffort: 有效强度,
    request: 输入.request,
  }
}

export function 组装文件树面板(
  文件树区: HTMLElement,
  新建按钮: HTMLElement,
  新建区: HTMLElement,
  文件树容器: HTMLElement,
): void {
  let 树滚动 = new 滚动容器()
  树滚动.className = 'tree-scroll'
  树滚动.replaceChildren(文件树容器)
  文件树区.replaceChildren(
    创建元素('div', { className: 'pane-title', children: [创建元素('span', { textContent: '任务与快照' }), 新建按钮] }),
    新建区,
    树滚动,
  )
}

export function 组装工作台主区(选项: {
  文件树区: HTMLElement
  正常编辑区: HTMLElement
  代码编辑器: HTMLElement
  预览区: HTMLElement
  预览内容: HTMLElement
  对比按钮: HTMLElement
  对比视图: HTMLElement
  底部区: HTMLElement
  底部Tab栏: HTMLElement
  底部内容: HTMLElement
  右侧区: HTMLElement
  活动栏: HTMLElement
}): HTMLElement {
  let 预览滚动 = new 滚动容器()
  预览滚动.className = 'preview-scroll'
  预览滚动.replaceChildren(选项.预览内容)
  选项.预览区.replaceChildren(
    创建元素('div', {
      className: 'preview-head',
      children: [创建元素('span', { textContent: '正文预览' }), 选项.对比按钮],
    }),
    预览滚动,
  )

  let 底部滚动 = new 滚动容器()
  底部滚动.className = 'preview-scroll'
  底部滚动.replaceChildren(选项.底部内容)
  选项.底部区.replaceChildren(选项.底部Tab栏, 底部滚动)

  let 左分割线 = 创建元素('div', { className: 'resizer-v' })
  let 中分割线 = 创建元素('div', { className: 'resizer-v' })
  let 底分割线 = 创建元素('div', { className: 'resizer-h' })
  let 右分割线 = 创建元素('div', { className: 'resizer-v' })

  绑定工作台拖拽(左分割线, 中分割线, 底分割线, 右分割线, 选项.文件树区, 选项.预览区, 选项.底部区, 选项.右侧区)

  选项.正常编辑区.className = 'editor-pane'
  选项.正常编辑区.replaceChildren(
    创建元素('div', { className: 'editor-col', children: 选项.代码编辑器 }),
    中分割线,
    选项.预览区,
  )
  选项.对比视图.style.display = 'none'

  let 中间竖排 = 创建元素('div', {
    className: 'center-split',
    children: [
      创建元素('div', { className: 'editor-pane', children: [选项.正常编辑区, 选项.对比视图] }),
      底分割线,
      选项.底部区,
    ],
  })

  return 创建元素('div', {
    className: 'workbench',
    children: [选项.活动栏, 选项.文件树区, 左分割线, 中间竖排, 右分割线, 选项.右侧区],
  })
}

export type 底部视图 = '演化参数' | '演化流程' | '原始日志'

export function 创建对比块视图(左标题: string, 左内容: string, 右标题: string, 右内容: string): HTMLElement {
  let 块 = (标题: string, 内容: string): HTMLElement =>
    创建元素('div', {
      className: 'diff-block',
      children: [
        创建元素('div', { className: 'diff-label', textContent: 标题 }),
        创建元素('div', { textContent: 内容 }),
      ],
    })
  return 创建元素('div', { className: 'diff-box', children: [块(左标题, 左内容), 块(右标题, 右内容)] })
}

export function 创建底部Tab栏(按钮表: Map<底部视图, HTMLButtonElement>, 切换: (视图: 底部视图) => void): HTMLElement {
  return 创建元素('div', {
    className: 'pane-tabs',
    children: (['演化参数', '演化流程', '原始日志'] as const).map((视图) => {
      let 按钮 = 创建元素('button', {
        type: 'button',
        className: 'pane-tab',
        textContent: 视图,
        onclick: (): void => 切换(视图),
      })
      按钮表.set(视图, 按钮)
      return 按钮
    }),
  })
}

function 提取提示字段(prompt: string, 前缀: string): string {
  let 行 = prompt.split('\n').find((s) => s.startsWith(前缀))
  return 行 === undefined ? '' : 行.slice(前缀.length).trim()
}

function 渲染演化流程图(
  当前快照: 演化快照,
  全部快照: readonly 演化快照[],
  点击节点: (id: string) => void,
): HTMLElement {
  let 链路: 演化快照[] = []
  let 已访问 = new Set<string>()
  let 游标: 演化快照 | undefined = 当前快照
  while (游标 !== undefined && 已访问.has(游标.id) === false) {
    已访问.add(游标.id)
    链路.unshift(游标)
    let 父id: string | null = 游标.parentId
    游标 = 父id === null ? undefined : 全部快照.find((s) => s.id === 父id)
  }
  let 节点列表: HTMLElement[] = []
  链路.forEach((节点, 索引) => {
    if (索引 > 0) 节点列表.push(创建元素('span', { className: 'flow-arrow', textContent: '->' }))
    let 按钮 = 创建元素('button', {
      type: 'button',
      className: 'flow-node',
      onclick: (): void => 点击节点(节点.id),
      children: [
        创建元素('span', { textContent: 节点.标签 }),
        创建元素('span', { className: 'flow-node-sub', textContent: `${String(节点.items.length)} 块 · ${节点.时间}` }),
      ],
    })
    按钮.dataset['active'] = String(节点.id === 当前快照.id)
    节点列表.push(按钮)
  })
  return 创建元素('div', { className: 'flow-track', children: 节点列表 })
}

export function 渲染底栏面板内容(
  视图: 底部视图,
  Tab按钮们: ReadonlyMap<底部视图, HTMLButtonElement>,
  内容容器: HTMLElement,
  当前快照: 演化快照 | undefined,
  全部快照: readonly 演化快照[],
  点击节点: (id: string) => void,
): void {
  for (let [项, 按钮] of Tab按钮们.entries()) {
    按钮.dataset['active'] = String(项 === 视图)
  }
  if (视图 === '原始日志') {
    内容容器.replaceChildren(
      创建对比块视图('本次提问', 当前快照?.prompt ?? '暂无', '模型原始返回', 当前快照?.rawReply ?? '暂无'),
    )
    return
  }
  if (当前快照 === undefined) {
    内容容器.textContent = '暂无演化记录'
    return
  }
  if (视图 === '演化流程') {
    内容容器.replaceChildren(渲染演化流程图(当前快照, 全部快照, 点击节点))
    return
  }
  let 理论 = 提取提示字段(当前快照.prompt, '注入理论/风格参数：')
  let 指令 = 提取提示字段(当前快照.prompt, '额外指令：')
  let 范围 = 提取提示字段(当前快照.prompt, '本次只修改')
  let 参数文本 = [
    `当前节点：${当前快照.id}`,
    `父节点：${当前快照.parentId ?? '无（根节点）'}`,
    `演化动作：${当前快照.标签}`,
    `作用范围：${范围 === '' ? '全篇' : 范围}`,
    ...(理论 === '' ? [] : [`注入理论：${理论}`]),
    ...(指令 === '' ? [] : [`额外指令：${指令}`]),
    `时间：${当前快照.时间}`,
  ].join('\n')
  内容容器.replaceChildren(创建对比块视图('演化参数', 参数文本, '数组规模', `${String(当前快照.items.length)} 块`))
}

export function 创建设置浮层内容(选项: {
  AI选择框: HTMLSelectElement
  温度输入: HTMLInputElement
  TopP输入: HTMLInputElement
  MaxTokens输入: HTMLInputElement
  思考强度选择: HTMLSelectElement
  关闭: () => void
}): HTMLElement {
  let 关闭按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '关闭', onclick: 选项.关闭 })
  return 创建元素('div', {
    className: 'settings-modal',
    onclick: (事件): void => 事件.stopPropagation(),
    children: [
      创建元素('div', {
        className: 'settings-head',
        children: [创建元素('span', { textContent: '模型设置' }), 关闭按钮],
      }),
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '调试模型' }), 选项.AI选择框],
      }),
      创建元素('div', {
        className: 'params-grid',
        children: [
          ['temperature', 选项.温度输入],
          ['top_p', 选项.TopP输入],
          ['max_tokens', 选项.MaxTokens输入],
          ['reasoning_effort', 选项.思考强度选择],
        ].map(([标题, 控件]) =>
          创建元素('div', { className: 'field', children: [创建元素('label', { textContent: String(标题) }), 控件] }),
        ),
      }),
    ],
  })
}

export function 格式化预览文本(
  快照: 演化快照 | undefined,
  已手动编辑: boolean,
  拍平: (items: readonly 演化数组项[]) => string,
  数组: readonly 演化数组项[],
): string {
  let 展示 = 已手动编辑 === false && 快照?.text !== null && 快照?.text !== undefined ? 快照.text : 拍平(数组)
  return 展示 === '' ? '暂无可预览内容' : 展示
}
