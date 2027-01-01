import { z } from 'zod'
import type {
  写作任务,
  写作任务摘要,
  写作任务状态,
  写作动态,
  写作消息,
} from '../../../model/writing/task/writing-task-contract'
import { API管理器 } from '../../global/manager/api-manager'
import { 创建元素 } from '../../global/tools/create-element'

let 本地存储键 = 'say-as:writing-debug-prefs:v1'

export let 本地偏好Schema = z
  .object({
    aiId: z.string().optional(),
    temperature: z.string().optional(),
    topP: z.string().optional(),
    maxTokens: z.string().optional(),
    reasoningEffort: z.enum(['', 'low', 'medium', 'high']).optional(),
    改稿模式: z.boolean().optional(),
    request: z.string().optional(),
    existingText: z.string().optional(),
    theories: z.record(z.string(), z.string()).optional(),
    lexicon: z.string().optional(),
  })
  .strict()

export type 本地偏好 = z.infer<typeof 本地偏好Schema>

export function 读取本地偏好(): 本地偏好 {
  try {
    let 原文 = window.localStorage.getItem(本地存储键)
    if (原文 === null) return {}
    let 解析 = 本地偏好Schema.safeParse(JSON.parse(原文))
    return 解析.success ? 解析.data : {}
  } catch {
    return {}
  }
}

export function 写入本地偏好(偏好: 本地偏好): void {
  try {
    window.localStorage.setItem(本地存储键, JSON.stringify(偏好))
  } catch {
    // 忽略存储配额限制
  }
}

export function 初始化全屏宿主样式(样式: CSSStyleDeclaration): void {
  样式.display = 'block'
  样式.width = '100%'
  样式.height = '100%'
  样式.minWidth = '0'
  样式.minHeight = '0'
}

export function 创建调试顶栏(模型标签: HTMLElement): HTMLElement {
  return 创建元素('header', {
    className: 'topbar',
    children: [
      创建元素('div', {
        className: 'topbar-left',
        children: [创建元素('strong', { textContent: 'Say As 写作调试台' }), 模型标签],
      }),
      创建元素('nav', {
        className: 'nav-links',
        children: [
          创建元素('a', { href: './main.html', textContent: '工作台' }),
          创建元素('a', { href: './landing.html', textContent: '介绍页' }),
        ],
      }),
    ],
  })
}

export function 创建活动栏(文件树按钮: HTMLElement, 设置按钮: HTMLElement): HTMLElement {
  return 创建元素('div', {
    className: 'activity-bar',
    children: [
      创建元素('div', { className: 'activity-group', children: [文件树按钮] }),
      创建元素('div', { className: 'activity-group', children: [设置按钮] }),
    ],
  })
}

export {
  创建对比块视图,
  创建底部Tab栏,
  创建设置浮层内容,
  格式化预览文本,
  渲染底栏面板内容,
  type 底部视图,
} from './writing-debug-panels'

export function 创建思考强度选择框(): HTMLSelectElement {
  return 创建元素('select', {
    children: [
      创建元素('option', { value: '', textContent: '默认' }),
      创建元素('option', { value: 'low', textContent: 'low' }),
      创建元素('option', { value: 'medium', textContent: 'medium' }),
      创建元素('option', { value: 'high', textContent: 'high' }),
    ],
  })
}

export function 绑定工作台拖拽(
  左线: HTMLElement,
  中线: HTMLElement,
  底线: HTMLElement,
  右线: HTMLElement,
  树区: HTMLElement,
  预览区: HTMLElement,
  底部区: HTMLElement,
  右侧区: HTMLElement,
): void {
  绑定拖拽分隔条(
    左线,
    '水平',
    () => 树区.getBoundingClientRect().width,
    (w) => {
      树区.style.width = `${String(Math.max(160, Math.min(480, w)))}px`
    },
  )
  绑定拖拽分隔条(
    中线,
    '水平',
    () => 预览区.getBoundingClientRect().width,
    (w) => {
      预览区.style.width = `${String(Math.max(180, Math.min(720, w)))}px`
    },
    true,
  )
  绑定拖拽分隔条(
    底线,
    '垂直',
    () => 底部区.getBoundingClientRect().height,
    (h) => {
      底部区.style.height = `${String(Math.max(90, Math.min(520, h)))}px`
    },
    true,
  )
  绑定拖拽分隔条(
    右线,
    '水平',
    () => 右侧区.getBoundingClientRect().width,
    (w) => {
      右侧区.style.width = `${String(Math.max(220, Math.min(520, w)))}px`
    },
    true,
  )
}

export function 创建调试历史项(选项: {
  任务: 写作任务摘要
  选中: boolean
  点击选中: () => void
  点击停止: () => void
}): HTMLElement {
  let 停止小按钮 =
    选项.任务.status === '运行中'
      ? [
          创建元素('button', {
            type: 'button',
            className: 'inline-stop',
            textContent: '停止',
            onclick: (事件): void => {
              事件.stopPropagation()
              选项.点击停止()
            },
          }),
        ]
      : []
  let 按钮 = 创建元素('button', {
    type: 'button',
    className: 'history-item',
    onclick: 选项.点击选中,
    children: [
      创建元素('span', { className: 'history-title', textContent: 选项.任务.request }),
      创建元素('div', {
        className: 'history-meta-row',
        children: [
          创建元素('span', {
            className: 'history-meta',
            children: [
              创建元素('span', { textContent: 选项.任务.status, style: { color: 取调试状态颜色(选项.任务.status) } }),
              ` · ${new Date(选项.任务.createdAt).toLocaleTimeString()}`,
            ],
          }),
          ...停止小按钮,
        ],
      }),
    ],
  })
  按钮.dataset['selected'] = String(选项.选中)
  return 按钮
}

export async function 连接调试实时频道(选项: {
  信号: AbortSignal
  是重连: boolean
  收到动态: (动态: 写作动态) => void
  重连刷新: () => Promise<void>
}): Promise<void> {
  if (选项.信号.aborted === true) return
  let 已重连 = false
  let 安排重连 = (): void => {
    if (已重连 === true || 选项.信号.aborted === true) return
    已重连 = true
    window.setTimeout((): void => void 连接调试实时频道({ ...选项, 是重连: true }), 3000)
  }
  let 结果 = await API管理器.请求postJson(
    '/api/project/writing-debug/watch',
    {},
    async (动态): Promise<void> => 选项.收到动态(动态),
    undefined,
    async (): Promise<void> => 安排重连(),
  )
  if (结果.status !== 'success') {
    安排重连()
    return
  }
  if (选项.是重连 === true) await 选项.重连刷新()
}

export type 演化数组项 = string | 演化数组项[]

export type 快照评审信息 = Readonly<{
  step: number
  action: '初始评估' | '前进' | '回退' | '达标结束'
  score: number
  feedback: string
  prompt: string
  rawReply: string
}>

export type 自动演化运行元数据 = Readonly<{
  aiId: string
  model: string
  baseUrl: string
  modelParams: Record<string, unknown>
  positiveTags: string[]
  negativeTags: string[]
  targetScore: number
  maxSteps: number
  parentSnapshotId: string | null
  startedAt: string
  operatorSystemPrompt?: string | undefined
  judgeSystemPrompt?: string | undefined
}>

export type 任务元数据 = Readonly<{
  aiId: string
  model: string
  baseUrl: string
  modelParams: Record<string, unknown>
  theories: Record<string, string>
  existingText: string | null
  autoEvolveRuns?: 自动演化运行元数据[] | undefined
}>

export type 演化快照 = Readonly<{
  id: string
  parentId: string | null
  标签: string
  时间: string
  items: 演化数组项[]
  text: string | null
  prompt: string
  rawReply: string
  evalInfo?: 快照评审信息
}>

let 评审内容Schema = z.object({
  snapshotId: z.string(),
  step: z.number(),
  action: z.enum(['初始评估', '前进', '回退', '达标结束']),
  score: z.number(),
  feedback: z.string(),
  prompt: z.string(),
  rawReply: z.string(),
})

export function 提取评审映射(消息列表: readonly 写作消息[]): Map<string, 快照评审信息> {
  let 映射 = new Map<string, 快照评审信息>()
  for (let 消息 of 消息列表) {
    if (消息.节点 !== '评审会话' || 消息.角色 !== '系统') continue
    try {
      let 解析 = 评审内容Schema.safeParse(JSON.parse(消息.内容))
      if (解析.success === true) {
        let { snapshotId, step, action, score, feedback, prompt, rawReply } = 解析.data
        映射.set(snapshotId, { step, action, score, feedback, prompt, rawReply })
      }
    } catch {
      // 忽略格式异常的评审消息
    }
  }
  return 映射
}

export let 演化数组项Schema: z.ZodType<演化数组项> = z.lazy(() =>
  z.union([z.string().min(1), z.array(演化数组项Schema).min(1)]),
)
export let 演化数组Schema = z.array(演化数组项Schema)

export function 尝试解析数组(文本: string | null): 演化数组项[] | null {
  if (文本 === null) return null
  try {
    let 解析 = 演化数组Schema.safeParse(JSON.parse(文本))
    return 解析.success ? 解析.data : null
  } catch {
    return null
  }
}

function 尝试从消息提取数组(原文: string): 演化数组项[] | null {
  let 开始 = 原文.indexOf('{')
  let 结束 = 原文.lastIndexOf('}')
  if (开始 < 0 || 结束 < 开始) return 尝试解析数组(原文)
  try {
    let 对象 = JSON.parse(原文.slice(开始, 结束 + 1)) as Record<string, unknown>
    let 候选 = 对象['结果数组'] ?? 对象['命题列表']
    let 解析 = 演化数组Schema.safeParse(候选)
    return 解析.success ? 解析.data : null
  } catch {
    return null
  }
}

function 解析迭代说明(原文: string | null): { id: string | null; parentId: string | null; 文本: string } {
  if (原文 === null || 原文 === '') return { id: null, parentId: null, 文本: '' }
  let 分隔 = 原文.indexOf('@@')
  if (分隔 < 0) return { id: null, parentId: null, 文本: 原文 }
  let 前 = 原文.slice(0, 分隔).trim()
  let 后 = 原文.slice(分隔 + 2).trim()
  let 冒号 = 前.indexOf('::')
  if (冒号 < 0) return { id: null, parentId: 前 === '' ? null : 前, 文本: 后 }
  let id部分 = 前.slice(0, 冒号).trim()
  let 父部分 = 前.slice(冒号 + 2).trim()
  return { id: id部分 === '' ? null : id部分, parentId: 父部分 === '' ? null : 父部分, 文本: 后 }
}

export function 从消息恢复快照(任务: 写作任务, 消息列表: readonly 写作消息[]): 演化快照[] {
  let 评审表 = 提取评审映射(消息列表)
  let 快照们: 演化快照[] = []
  let 上一提问: 写作消息 | null = null
  for (let 消息 of 消息列表) {
    if (消息.角色 === '提问') {
      上一提问 = 消息
      continue
    }
    if (消息.角色 !== '回答' || 上一提问 === null) continue
    let 节点名 = 上一提问.节点 ?? '生成命题'
    let 时间 = new Date(消息.时间).toLocaleTimeString()
    let { id: 显式id, parentId, 文本: 说明文本 } = 解析迭代说明(上一提问.说明)
    let 快照id = 显式id ?? `hist_${任务.id}_${String(消息.序号)}`
    let 评审 = 评审表.get(快照id)
    let 默认父id = 快照们[快照们.length - 1]?.id ?? null
    if (节点名 === '拍平正文') {
      let 实际父id = parentId ?? 默认父id
      let 父快照 = 快照们.find((s) => s.id === 实际父id) ?? 快照们[快照们.length - 1]
      快照们.push({
        id: 快照id,
        parentId: 实际父id,
        标签: 说明文本 === '' ? '拍平正文' : `拍平正文 · ${说明文本}`,
        时间,
        items: 父快照?.items ?? [],
        text: 消息.内容.trim(),
        prompt: 上一提问.内容,
        rawReply: 消息.内容,
        ...(评审 === undefined ? {} : { evalInfo: 评审 }),
      })
      上一提问 = null
      continue
    }
    let 提取 = 尝试从消息提取数组(消息.内容)
    if (提取 !== null) {
      let 是初始 = 节点名 === '生成命题'
      let 基础标签 = 是初始 ? '初始命题' : 节点名
      let 标签 = 说明文本 === '' ? 基础标签 : `${基础标签} · ${说明文本}`
      快照们.push({
        id: 快照id,
        parentId: 是初始 ? null : (parentId ?? 默认父id),
        标签,
        时间,
        items: 提取,
        text: null,
        prompt: 上一提问.内容,
        rawReply: 消息.内容,
        ...(评审 === undefined ? {} : { evalInfo: 评审 }),
      })
    }
    上一提问 = null
  }
  return 快照们
}

export function 递归拼合项(项: 演化数组项): string {
  return typeof 项 === 'string' ? 项 : 项.map(递归拼合项).join('')
}

export function 拍平数组为预览(items: readonly 演化数组项[]): string {
  if (items.length === 0) return ''
  let 含子数组 = items.some((项) => Array.isArray(项))
  if (含子数组 === false) return items.map(递归拼合项).join('\n')
  return items.map(递归拼合项).join('\n\n')
}

export function 绑定拖拽分隔条(
  分隔条: HTMLElement,
  方向: '水平' | '垂直',
  开始取基准: () => number,
  更新大小: (新值: number) => void,
  反向 = false,
): void {
  分隔条.onpointerdown = (起始事件): void => {
    起始事件.preventDefault()
    分隔条.dataset['dragging'] = 'true'
    分隔条.setPointerCapture(起始事件.pointerId)
    let 起点 = 方向 === '水平' ? 起始事件.clientX : 起始事件.clientY
    let 基准 = 开始取基准()
    let 移动 = (事件: PointerEvent): void => {
      let 当前 = 方向 === '水平' ? 事件.clientX : 事件.clientY
      let 差值 = 当前 - 起点
      更新大小(反向 ? 基准 - 差值 : 基准 + 差值)
    }
    let 结束 = (): void => {
      分隔条.dataset['dragging'] = 'false'
      分隔条.removeEventListener('pointermove', 移动)
      分隔条.removeEventListener('pointerup', 结束)
      分隔条.removeEventListener('pointercancel', 结束)
    }
    分隔条.addEventListener('pointermove', 移动)
    分隔条.addEventListener('pointerup', 结束)
    分隔条.addEventListener('pointercancel', 结束)
  }
}

export function 取调试状态颜色(状态: 写作任务状态): string {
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

export function 解析调试模型参数(输入: {
  temperature: string
  topP: string
  maxTokens: string
  reasoningEffort: string
}): { temperature?: number; topP?: number; maxTokens?: number; reasoningEffort?: 'low' | 'medium' | 'high' } {
  let 解析数字 = (原文: string, 名称: string): number | undefined => {
    let 文本 = 原文.trim()
    if (文本 === '') return undefined
    let 数 = Number(文本)
    if (Number.isFinite(数) === false) throw new Error(`${名称} 必须是有效数字`)
    return 数
  }
  let temperature = 解析数字(输入.temperature, 'temperature')
  let topP = 解析数字(输入.topP, 'top_p')
  let maxTokens = 解析数字(输入.maxTokens, 'max_tokens')
  let 强度 = 输入.reasoningEffort
  let reasoningEffort: 'low' | 'medium' | 'high' | undefined =
    强度 === 'low' || 强度 === 'medium' || 强度 === 'high' ? 强度 : undefined
  return {
    ...(temperature !== undefined ? { temperature } : {}),
    ...(topP !== undefined ? { topP } : {}),
    ...(maxTokens !== undefined ? { maxTokens } : {}),
    ...(reasoningEffort !== undefined ? { reasoningEffort } : {}),
  }
}

export { 调试页面样式 } from './writing-debug-styles'

export function 提取任务快照列表(任务: 写作任务, 消息列表: readonly 写作消息[]): 演化快照[] {
  let 恢复 = 从消息恢复快照(任务, 消息列表)
  if (恢复.length > 0) return 恢复
  let 数组 = 尝试解析数组(任务.text)
  if (数组 === null) return []
  let 最后回答 = [...消息列表].reverse().find((m) => m.角色 === '回答')?.内容 ?? ''
  let 最后提问 = [...消息列表].reverse().find((m) => m.角色 === '提问')?.内容 ?? ''
  return [
    {
      id: `task_${任务.id}`,
      parentId: null,
      标签: '初始命题',
      时间: new Date(任务.createdAt).toLocaleTimeString(),
      items: 数组,
      text: null,
      prompt: 最后提问,
      rawReply: 最后回答,
    },
  ]
}

export {
  创建文件树文件夹节点,
  展示树右键菜单,
  执行批量删除节点,
  执行确认并批量删除,
  收集可见树节点键,
  计算点击后多选,
  计算范围多选,
} from './writing-debug-tree'
