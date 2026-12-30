import { z } from 'zod'
import { 列出调试AI配置, 获得环境变量, 获得调试AI配置 } from '../../global/env/env'
import { 集线器模型 } from '../../model/hub/hub-model'
import {
  写作运行器,
  岗位列表,
  理论库,
  type 作答请求,
  type 写作进度,
  type 岗位,
  type 指定搭配,
  type 步骤进度,
} from '../../model/writing/index'
import {
  写作任务Schema,
  写作任务摘要Schema,
  写作流程Schema,
  重置运行中节点,
  type 写作任务,
  type 写作任务摘要,
  type 写作动态,
  type 写作流程,
  type 写作消息,
} from '../../model/writing/task/writing-task-contract'
import { 随机抽签 } from './draw-lots'
import { 保存调试存档, 删除调试存档, 读取全部调试存档, 读取单条调试存档, type 调试元信息 } from './writing-debug-store'

export let 调试理论选项Schema = z
  .object({
    切入点: z.string().optional(),
    结构与衔接: z.string().optional(),
    语气与用词: z.string().optional(),
    内容与细节: z.string().optional(),
    对话与视角: z.string().optional(),
  })
  .strict()

export let 调试模型参数Schema = z
  .object({
    temperature: z.number().min(0).max(2).optional(),
    topP: z.number().min(0).max(1).optional(),
    maxTokens: z.number().int().positive().optional(),
    reasoningEffort: z.enum(['low', 'medium', 'high']).optional(),
  })
  .strict()

export type 调试模型参数 = z.infer<typeof 调试模型参数Schema>

export let 启动调试参数Schema = z
  .object({
    request: z.string().trim().min(1),
    existingText: z.string().trim().min(1).nullable(),
    theories: 调试理论选项Schema.optional(),
    aiId: z.string().trim().min(1).optional(),
    modelParams: 调试模型参数Schema.optional(),
  })
  .strict()

export type 启动调试参数 = z.infer<typeof 启动调试参数Schema>

export let 调试理论列表Schema = z
  .object({ 岗们: z.array(z.object({ 岗位: z.string(), 可选: z.array(z.string()) }).strict()) })
  .strict()

export let 调试AI列表项Schema = z.object({ id: z.string(), model: z.string(), baseUrl: z.string() }).strict()

type 对话项 = { role: 'system' | 'user' | 'assistant'; content: string }

let 调试任务表 = new Map<string, { 任务: 写作任务; 消息: 写作消息[]; 元信息: 调试元信息 }>()
let 调试停止表 = new Map<string, () => 写作任务>()
let 最大保留条数 = 30
let 理论库实例 = new 理论库()

export let 调试写作集线器 = new 集线器模型<{ 动态: 写作动态 }>()

export function 确保开发模式(): void {
  if (获得环境变量().NODE_ENV !== 'development') {
    throw new Error('写作调试台仅在开发模式 (NODE_ENV=development) 下可用')
  }
}

export function 列出调试理论选项(): { 岗们: { 岗位: 岗位; 可选: string[] }[] } {
  确保开发模式()
  return { 岗们: 岗位列表.map((岗) => ({ 岗位: 岗, 可选: 理论库实例.列出可选(岗) })) }
}

export function 获得调试AI列表(): z.infer<typeof 调试AI列表项Schema>[] {
  确保开发模式()
  return 列出调试AI配置().map(({ id, model, baseUrl }) => ({ id, model, baseUrl }))
}

let 调试中断说明 = '运行这次任务的开发服务已重启，任务尚未完成。'

async function 修正残留运行中存档(存档: { task: 写作任务; messages: 写作消息[] }): Promise<写作任务> {
  if (存档.task.status !== '运行中' || 调试停止表.has(存档.task.id) === true) return 存档.task
  let 流程 = 存档.task.flow === null ? null : 重置运行中节点(存档.task.flow)
  let 修正后: 写作任务 = { ...存档.task, status: '未完成', flow: 流程, error: 调试中断说明 }
  await 保存调试存档({ task: 修正后, messages: 存档.messages }).catch(() => {})
  return 修正后
}

export async function 列出调试任务(): Promise<写作任务摘要[]> {
  确保开发模式()
  let 合并表 = new Map<string, 写作任务摘要>()
  for (let { 任务 } of 调试任务表.values()) {
    let { flow: _流程, text: _正文, error: _错误, ...摘要 } = 任务
    合并表.set(任务.id, 写作任务摘要Schema.parse(摘要))
  }
  for (let 存档 of await 读取全部调试存档()) {
    if (合并表.has(存档.task.id) === true) continue
    let 任务 = await 修正残留运行中存档(存档)
    let { flow: _流程, text: _正文, error: _错误, ...摘要 } = 任务
    合并表.set(任务.id, 写作任务摘要Schema.parse(摘要))
  }
  return [...合并表.values()].sort((甲, 乙) => 乙.createdAt.localeCompare(甲.createdAt)).slice(0, 最大保留条数)
}

export async function 读取调试任务(任务id: string): Promise<{ task: 写作任务; messages: 写作消息[] } | null> {
  确保开发模式()
  let 项 = 调试任务表.get(任务id)
  if (项 !== undefined) return { task: 写作任务Schema.parse(项.任务), messages: [...项.消息] }
  let 存档 = await 读取单条调试存档(任务id)
  if (存档 === null) return null
  let 任务 = await 修正残留运行中存档(存档)
  return { task: 任务, messages: 存档.messages }
}

function 转为展示流程(步骤列表: readonly 步骤进度[]): 写作流程 {
  return 写作流程Schema.parse({
    节点列表: 步骤列表.map(({ 名称, 用途, 参数, 状态, 耗时毫秒 }) => ({
      名称,
      类型: 名称,
      用途,
      参数: JSON.stringify(参数, null, 2),
      状态,
      耗时毫秒,
    })),
    边列表: 步骤列表.slice(1).flatMap((步, 序号) => {
      let 前 = 步骤列表[序号]
      return 前 === undefined ? [] : [{ 从: 前.名称, 到: 步.名称 }]
    }),
  })
}

function 转为展示消息({ 新消息 }: 写作进度, 序号: number): 写作消息[] {
  if (新消息 === null) return []
  let { 阶段, 角色, 说明, 内容, 时间 } = 新消息
  return [{ 序号, 节点: 阶段, 角色, 说明: 说明 === '' ? null : 说明, 内容, 时间 }]
}

let 接口返回Schema = z
  .object({
    choices: z
      .array(z.object({ message: z.object({ content: z.string().nullable().optional() }).passthrough() }))
      .min(1),
  })
  .passthrough()

function 创建AI作答方(
  信号: AbortSignal,
  配置: { baseUrl: string; apiKey: string; model: string },
  模型参数?: 调试模型参数,
): (请求: 作答请求) => Promise<string> {
  let 端点 = `${配置.baseUrl.replace(/\/+$/u, '')}/chat/completions`
  let 会话消息: 对话项[] = [
    {
      role: 'system',
      content:
        '请严格按照用户每一步的要求作答；如果要求按照 JSON Schema 输出，只输出单个合法 JSON 对象，不要附加代码块或额外解释。',
    },
  ]

  return async (请求: 作答请求): Promise<string> => {
    if (信号.aborted === true) throw new Error('调试任务已停止')
    会话消息.push({ role: 'user', content: 请求.内容 })

    let 请求体: Record<string, unknown> = {
      model: 配置.model,
      messages: 会话消息,
      ...(模型参数?.temperature !== undefined ? { temperature: 模型参数.temperature } : {}),
      ...(模型参数?.topP !== undefined ? { top_p: 模型参数.topP } : {}),
      ...(模型参数?.maxTokens !== undefined ? { max_tokens: 模型参数.maxTokens } : {}),
      ...(模型参数?.reasoningEffort !== undefined ? { reasoning_effort: 模型参数.reasoningEffort } : {}),
    }

    let 响应 = await fetch(端点, {
      method: 'POST',
      signal: 信号,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${配置.apiKey}` },
      body: JSON.stringify(请求体),
    })

    if (响应.ok === false) {
      let 错误正文 = await 响应.text().catch(() => '')
      throw new Error(`模型请求失败 (${String(响应.status)}): ${错误正文.slice(0, 300)}`)
    }

    let 原始JSON: unknown = await 响应.json()
    let 解析 = 接口返回Schema.parse(原始JSON)
    let 回复 = 解析.choices[0]?.message.content ?? ''
    if (回复.trim() === '') throw new Error('模型返回了空内容')
    会话消息.push({ role: 'assistant', content: 回复 })
    return 回复
  }
}

export function 启动调试写作(参数: 启动调试参数): 写作任务 {
  确保开发模式()
  let 控制器 = new AbortController()
  // 启动前先校验 AI 配置，缺少环境变量时立即报错
  let 配置 = 获得调试AI配置(参数.aiId)
  let 作答方 = 创建AI作答方(控制器.signal, 配置, 参数.modelParams)

  let 现在 = new Date().toISOString()
  let 任务: 写作任务 = {
    id: globalThis.crypto.randomUUID(),
    request: 参数.request,
    previousTaskId: null,
    status: '运行中',
    createdAt: 现在,
    elapsedMs: null,
    flow: null,
    text: null,
    error: null,
  }
  let 元信息: 调试元信息 = {
    aiId: 配置.id,
    model: 配置.model,
    baseUrl: 配置.baseUrl,
    modelParams: 参数.modelParams ?? {},
    theories: Object.fromEntries(
      Object.entries(参数.theories ?? {}).filter((项): 项 is [string, string] => 项[1] !== undefined),
    ),
    existingText: 参数.existingText,
  }
  let 初始消息: 写作消息 = {
    序号: 0,
    节点: null,
    角色: '系统',
    说明: '本次调试参数',
    内容: JSON.stringify(
      {
        模型: `${元信息.aiId} (${元信息.model})`,
        接口: 元信息.baseUrl,
        模型参数: 元信息.modelParams,
        指定理论: Object.keys(元信息.theories).length > 0 ? 元信息.theories : '随机抽签',
        模式: 元信息.existingText === null ? '从零新写' : '现有稿件改稿',
      },
      null,
      2,
    ),
    时间: 现在,
  }
  let 记录项: { 任务: 写作任务; 消息: 写作消息[]; 元信息: 调试元信息 } = { 任务, 消息: [初始消息], 元信息 }

  // 新任务插在最前，超出上限时清理最旧的已完成记录
  let 旧表 = [...调试任务表.entries()]
  调试任务表.clear()
  调试任务表.set(任务.id, 记录项)
  for (let [键, 值] of 旧表.slice(0, 最大保留条数 - 1)) 调试任务表.set(键, 值)

  let 指定: 指定搭配 = 参数.theories ?? {}
  void 运行调试任务(记录项, 控制器, 作答方, 参数.existingText, 指定)
  return 任务
}

export async function 停止调试写作(任务id: string): Promise<写作任务> {
  确保开发模式()
  let 停下 = 调试停止表.get(任务id)
  if (停下 !== undefined) return 停下()
  let 已有 = await 读取调试任务(任务id)
  if (已有 === null) throw new Error('没有找到这个调试任务')
  return 已有.task
}

export async function 删除调试写作(任务id: string): Promise<void> {
  确保开发模式()
  let 已有 = await 读取调试任务(任务id)
  if (已有 === null) throw new Error('没有找到这个调试任务')
  if (已有.task.status === '运行中') throw new Error('任务还在运行，停止或结束后才能删除')
  调试任务表.delete(任务id)
  await 删除调试存档(任务id)
}

async function 运行调试任务(
  记录项: { 任务: 写作任务; 消息: 写作消息[]; 元信息: 调试元信息 },
  控制器: AbortController,
  作答方: (请求: 作答请求) => Promise<string>,
  原正文: string | null,
  指定: 指定搭配,
): Promise<void> {
  let 开始 = Date.now()
  let 状态 = { 已停止: false }
  let 写盘队列: Promise<void> = Promise.resolve()
  let 落盘 = (): void => {
    let 快照 = { task: 记录项.任务, messages: [...记录项.消息], meta: 记录项.元信息 }
    写盘队列 = 写盘队列.then(async (): Promise<void> => {
      await 保存调试存档(快照).catch((错误) => {
        console.error('[say-as][writing-debug] 保存调试历史失败:', 错误)
      })
    })
  }
  let 广播 = (新消息: 写作消息[]): void => {
    if (新消息.length > 0) 记录项.消息 = [...记录项.消息, ...新消息]
    void 调试写作集线器.广播({ 动态: { task: 记录项.任务, newMessages: 新消息 } })
    落盘()
  }

  调试停止表.set(记录项.任务.id, () => {
    if (状态.已停止 === true) return 记录项.任务
    状态.已停止 = true
    控制器.abort()
    let 流程 = 记录项.任务.flow === null ? null : 重置运行中节点(记录项.任务.flow)
    记录项.任务 = { ...记录项.任务, status: '未完成', flow: 流程, error: '已手动停止', elapsedMs: Date.now() - 开始 }
    调试停止表.delete(记录项.任务.id)
    广播([])
    return 记录项.任务
  })
  广播([])

  try {
    let 运行器 = new 写作运行器({ 作答方, 抽签: 随机抽签 })
    let 结果 = await 运行器.运行({
      需求: 记录项.任务.request,
      原正文,
      指定,
      恢复: null,
      进度回调: (进度): void => {
        if (状态.已停止 === true) return
        记录项.任务 = { ...记录项.任务, flow: 转为展示流程(进度.步骤列表), text: 进度.正文 }
        广播(转为展示消息(进度, 记录项.消息.length))
      },
    })
    if (状态.已停止 === true) return
    记录项.任务 = { ...记录项.任务, status: '成功', text: 结果.text, error: null, elapsedMs: Date.now() - 开始 }
  } catch (错误) {
    if (状态.已停止 === true || 控制器.signal.aborted === true) return
    console.error('[say-as][writing-debug] 调试写作失败:', 错误)
    记录项.任务 = {
      ...记录项.任务,
      status: '失败',
      error: 错误 instanceof Error ? 错误.message : String(错误),
      elapsedMs: Date.now() - 开始,
    }
  } finally {
    调试停止表.delete(记录项.任务.id)
  }
  广播([])
}
