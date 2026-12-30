import { z } from 'zod'
import type { 写作任务摘要, 写作任务状态, 写作动态 } from '../../../model/writing/task/writing-task-contract'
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

export let 调试页面样式 = `
  .root { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--背景颜色); color: var(--文字颜色); }
  .topbar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--间距-3);
    padding: var(--间距-2) var(--间距-4);
    border-bottom: 1px solid var(--边框颜色);
  }
  .topbar-left { display: flex; align-items: center; gap: var(--间距-3); flex-wrap: wrap; }
  .model-badge { font-size: 12px; color: var(--次要文字颜色); }
  .model-badge[data-error='true'] { color: var(--错误前景); }
  .nav-links { display: flex; gap: var(--间距-3); font-size: 13px; }
  .nav-links a { color: var(--次要文字颜色); text-decoration: none; }
  .layout { display: grid; grid-template-columns: 340px minmax(0, 1fr); flex: 1 1 0; min-height: 0; }
  .sidebar { min-width: 0; min-height: 0; border-right: 1px solid var(--边框颜色); }
  .sidebar-inner { display: flex; flex-direction: column; gap: var(--间距-3); padding: var(--间距-4); }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--次要文字颜色); }
  textarea, select, input {
    width: 100%;
    box-sizing: border-box;
    padding: 7px 9px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-中);
    background: var(--卡片背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 13px;
  }
  textarea { resize: vertical; line-height: 1.5; }
  .params-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .param-item { display: flex; flex-direction: column; gap: 3px; }
  .param-item span { font-size: 11px; color: var(--次要文字颜色); }
  .theory-grid { display: flex; flex-direction: column; gap: 6px; }
  .theory-row { display: grid; grid-template-columns: 76px minmax(0, 1fr); align-items: center; gap: 8px; }
  .theory-row span { font-size: 12px; color: var(--次要文字颜色); }
  .mode-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .action-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
  .mode-tab {
    padding: 6px 10px;
    border: 1px solid var(--边框颜色);
    border-radius: var(--圆角-中);
    background: var(--背景颜色);
    color: var(--文字颜色);
    font-family: inherit;
    font-size: 13px;
    cursor: pointer;
  }
  .mode-tab[data-active='true'] { border-color: var(--主色调); background: var(--主色调-极淡); font-weight: 500; }
  .history-list { display: flex; flex-direction: column; gap: 6px; }
  .history-item { text-align: left; padding: 8px 10px; border-radius: var(--圆角-中); border: 1px solid var(--边框颜色); background: var(--背景颜色); color: var(--文字颜色); font-family: inherit; cursor: pointer; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .history-item[data-selected='true'] { border-color: var(--主色调); background: var(--主色调-极淡); }
  .history-title { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .history-meta-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .history-meta { font-size: 11px; color: var(--次要文字颜色); }
  .inline-stop { padding: 1px 6px; border: 1px solid var(--边框颜色); border-radius: var(--圆角-小); background: var(--卡片背景颜色); color: var(--错误前景); font-family: inherit; font-size: 11px; cursor: pointer; }
  .detail { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .flow-area { flex-shrink: 0; padding: var(--间距-3) var(--间距-4); border-bottom: 1px solid var(--边框颜色); }
  .flow-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 24px; }
  .task-body { display: flex; flex: 1 1 0; min-width: 0; min-height: 0; }
  .task-body > lsby-writing-conversation-log { flex: 2 1 0; }
  .task-body > lsby-writing-text-preview { flex: 3 1 0; border-left: 1px solid var(--边框颜色); }
  .task-body[data-text='none'] > lsby-writing-text-preview { display: none !important; }
  .task-body[data-text='expanded'] > lsby-writing-conversation-log { display: none !important; }
  @media (max-width: 960px) {
    .layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 46%) minmax(0, 1fr); }
    .sidebar { border-right: none; border-bottom: 1px solid var(--边框颜色); }
    .task-body { flex-direction: column; }
    .task-body > lsby-writing-conversation-log { flex-grow: 1; }
    .task-body > lsby-writing-text-preview { border-left: none; border-top: 1px solid var(--边框颜色); }
  }
`
