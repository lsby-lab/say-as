import { z } from 'zod'
import { 列出调试AI配置, 获得环境变量, 获得调试AI配置 } from '../../global/env/env'
import { 集线器模型 } from '../../model/hub/hub-model'
import {
  不使用人格塑造,
  人格库,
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
  写作任务类型Schema,
  写作流程Schema,
  重置运行中节点,
  type 写作任务,
  type 写作任务摘要,
  type 写作动态,
  type 写作流程,
  type 写作消息,
} from '../../model/writing/task/writing-task-contract'
import { 随机抽签 } from './draw-lots'
import {
  创建AI作答方,
  执行数组迭代模型调用,
  演化数组项Schema,
  迭代数组参数Schema,
  type 演化数组项,
  type 迭代数组参数,
} from './writing-debug-iterate'
import { 保存调试存档, 删除调试存档, 读取全部调试存档, 读取单条调试存档, type 调试元信息 } from './writing-debug-store'

export { 演化数组项Schema, 迭代数组参数Schema }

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
    taskType: 写作任务类型Schema.default('新写'),
    request: z.string().trim().min(1),
    existingText: z.string().trim().min(1).nullable(),
    theories: 调试理论选项Schema.optional(),
    lexicon: z.string().optional(),
    aiId: z.string().trim().min(1).optional(),
    modelParams: 调试模型参数Schema.optional(),
  })
  .strict()

export type 启动调试参数 = z.infer<typeof 启动调试参数Schema>

export let 调试理论列表Schema = z
  .object({
    岗们: z.array(z.object({ 岗位: z.string(), 可选: z.array(z.string()) }).strict()),
    词汇底色: z.array(z.string()),
  })
  .strict()

export let 调试AI列表项Schema = z.object({ id: z.string(), model: z.string(), baseUrl: z.string() }).strict()

let 调试任务表 = new Map<string, { 任务: 写作任务; 消息: 写作消息[]; 元信息: 调试元信息 }>()
let 调试停止表 = new Map<string, () => 写作任务>()
let 最大保留条数 = 30
let 理论库实例 = new 理论库()
let 人格库实例 = new 人格库()

export let 调试写作集线器 = new 集线器模型<{ 动态: 写作动态 }>()

export function 确保开发模式(): void {
  if (获得环境变量().NODE_ENV !== 'development') {
    throw new Error('写作调试台仅在开发模式 (NODE_ENV=development) 下可用')
  }
}

export function 列出调试理论选项(): { 岗们: { 岗位: 岗位; 可选: string[] }[]; 词汇底色: string[] } {
  确保开发模式()
  return {
    岗们: 岗位列表.map((岗) => ({ 岗位: 岗, 可选: 理论库实例.列出可选(岗) })),
    词汇底色: [不使用人格塑造, ...人格库实例.列出可选()],
  }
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

export function 启动调试写作(参数: 启动调试参数): 写作任务 {
  确保开发模式()
  let 控制器 = new AbortController()
  // 启动前先校验 AI 配置，缺少环境变量时立即报错
  let 配置 = 获得调试AI配置(参数.aiId)
  let 作答方 = 创建AI作答方(控制器.signal, 配置, 参数.modelParams)

  let 现在 = new Date().toISOString()
  let 附加文本 = 参数.taskType === '新写' ? null : 参数.existingText
  if (参数.taskType !== '新写' && (附加文本 === null || 附加文本.trim() === '')) {
    throw new Error(`${参数.taskType}模式必须提供附加文本`)
  }
  let 任务: 写作任务 = {
    id: globalThis.crypto.randomUUID(),
    request: 参数.request,
    taskType: 参数.taskType,
    existingText: 附加文本,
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
        人格种子词: 参数.lexicon !== undefined && 参数.lexicon !== '' ? 参数.lexicon : '随机抽签',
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

  if (参数.taskType !== '新写' && 附加文本 !== null) {
    let 命题列表 = 附加文本
      .split(/\r?\n/u)
      .map((s) => s.trim())
      .filter((s) => s !== '')
    if (命题列表.length === 0) throw new Error('附加文本按行拆解后为空')
    let 回答内容 = JSON.stringify({ 命题列表 })
    let 提问内容 = `任务类型：${参数.taskType}\n用户需求：${参数.request}\n\n附加文本（已按换行拆分为初始命题）：\n${附加文本}`
    记录项.消息.push(
      { 序号: 1, 节点: '生成命题', 角色: '提问', 说明: null, 内容: 提问内容, 时间: 现在 },
      { 序号: 2, 节点: '生成命题', 角色: '回答', 说明: null, 内容: 回答内容, 时间: 现在 },
    )
    记录项.任务 = { ...任务, status: '成功', elapsedMs: 0, text: JSON.stringify(命题列表, null, 2) }
    void 保存调试存档({ task: 记录项.任务, messages: [...记录项.消息], meta: 记录项.元信息 })
    void 调试写作集线器.广播({ 动态: { task: 记录项.任务, newMessages: 记录项.消息.slice(1) } })
    return 记录项.任务
  }

  let 指定: 指定搭配 = 参数.theories ?? {}
  void 运行调试任务(记录项, 控制器, 作答方, null, 指定, 参数.lexicon)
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
  void 调试写作集线器.广播({
    动态: {
      task: 已有.task,
      newMessages: [
        { 序号: 0, 节点: '删除任务', 角色: '系统', 说明: '删除任务', 内容: 任务id, 时间: new Date().toISOString() },
      ],
    },
  })
}

export async function 删除调试快照(任务id: string, 快照id列表: readonly string[]): Promise<void> {
  确保开发模式()
  let 存档 = await 读取单条调试存档(任务id)
  if (存档 === null) throw new Error('没有找到这个调试任务')
  let 解析节点 = (提问说明: string | null, 回答序号: number): { id: string; parentId: string } => {
    let 默认id = `hist_${任务id}_${String(回答序号)}`
    if (提问说明 === null) return { id: 默认id, parentId: '' }
    let 分隔 = 提问说明.indexOf('@@')
    if (分隔 < 0) return { id: 默认id, parentId: '' }
    let 头 = 提问说明.slice(0, 分隔).trim()
    let 冒号 = 头.indexOf('::')
    if (冒号 < 0) return { id: 默认id, parentId: 头 }
    let 显式 = 头.slice(0, 冒号).trim()
    return { id: 显式 === '' ? 默认id : 显式, parentId: 头.slice(冒号 + 2).trim() }
  }
  let 待删 = new Set(快照id列表)
  let 扩展删 = true
  while (扩展删) {
    扩展删 = false
    let 上一个id = ''
    for (let i = 0; i < 存档.messages.length; i++) {
      let 提问 = 存档.messages[i]
      let 回答 = 存档.messages[i + 1]
      if (提问?.角色 !== '提问' || 回答?.角色 !== '回答') continue
      let { id: 当前id, parentId: 显式父id } = 解析节点(提问.说明, 回答.序号)
      let 实际父id = 提问.节点 === '生成命题' ? '' : 显式父id === '' ? 上一个id : 显式父id
      上一个id = 当前id
      if (待删.has(当前id)) continue
      if (实际父id !== '' && 待删.has(实际父id)) {
        待删.add(当前id)
        扩展删 = true
      }
    }
  }
  let 过滤后: 写作消息[] = []
  for (let i = 0; i < 存档.messages.length; i++) {
    let 当前 = 存档.messages[i]
    if (当前 === undefined) continue
    let 下一条 = 存档.messages[i + 1]
    if (当前.角色 === '提问' && 下一条?.角色 === '回答' && 待删.has(解析节点(当前.说明, 下一条.序号).id)) {
      i++
      continue
    }
    过滤后.push(当前)
  }
  let 最新回答 = [...过滤后].reverse().find((m) => m.角色 === '回答')?.内容 ?? null
  let 更新后 = { ...存档, task: { ...存档.task, text: 最新回答 }, messages: 过滤后 }
  let 内存项 = 调试任务表.get(任务id)
  if (内存项 !== undefined) {
    内存项.消息 = 过滤后
    内存项.任务 = 更新后.task
  }
  await 保存调试存档(更新后)
}

async function 运行调试任务(
  记录项: { 任务: 写作任务; 消息: 写作消息[]; 元信息: 调试元信息 },
  控制器: AbortController,
  作答方: (请求: 作答请求) => Promise<string>,
  原正文: string | null,
  指定: 指定搭配,
  词汇底色: string | undefined,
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
      ...(词汇底色 !== undefined ? { 种子词: 词汇底色 } : {}),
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

async function 追加迭代记录到存档(
  参数: 迭代数组参数,
  提问内容: string,
  最后回复: string,
  新数组: readonly 演化数组项[],
  新正文: string | null,
  说明: string,
): Promise<string | null> {
  if (参数.taskId === null) return null
  let 现在 = new Date().toISOString()
  let 最新文本 = 新正文 ?? JSON.stringify(新数组, null, 2)
  let 分隔 = 说明.indexOf('@@')
  let 头 = 分隔 >= 0 ? 说明.slice(0, 分隔).trim() : ''
  let 冒号 = 头.indexOf('::')
  let 显式id = 冒号 > 0 ? 头.slice(0, 冒号).trim() : ''
  let 快照id: string | null = 显式id !== '' ? 显式id : null

  let 内存项 = 调试任务表.get(参数.taskId)
  if (内存项 !== undefined) {
    let 起始序号 = 内存项.消息.length
    let 新增消息: 写作消息[] = [
      { 序号: 起始序号, 节点: 参数.mode, 角色: '提问', 说明, 内容: 提问内容, 时间: 现在 },
      { 序号: 起始序号 + 1, 节点: 参数.mode, 角色: '回答', 说明: null, 内容: 最后回复, 时间: 现在 },
    ]
    内存项.消息 = [...内存项.消息, ...新增消息]
    内存项.任务 = { ...内存项.任务, text: 最新文本 }
    if (快照id === null) 快照id = `hist_${参数.taskId}_${String(起始序号 + 1)}`
  }

  let 存档 = await 读取单条调试存档(参数.taskId)
  if (存档 === null) return 快照id
  let 起始序号 = 存档.messages.length
  if (快照id === null) 快照id = `hist_${参数.taskId}_${String(起始序号 + 1)}`
  let 新增消息: 写作消息[] = [
    { 序号: 起始序号, 节点: 参数.mode, 角色: '提问', 说明, 内容: 提问内容, 时间: 现在 },
    { 序号: 起始序号 + 1, 节点: 参数.mode, 角色: '回答', 说明: null, 内容: 最后回复, 时间: 现在 },
  ]
  let 更新后任务 = { ...存档.task, text: 最新文本 }
  await 保存调试存档({ ...存档, task: 更新后任务, messages: [...存档.messages, ...新增消息] }).catch((错误) => {
    console.error('[say-as][writing-debug] 追加迭代记录失败:', 错误)
  })
  void 调试写作集线器.广播({ 动态: { task: 更新后任务, newMessages: 新增消息 } })
  return 快照id
}

export async function 追加操作快照到存档(参数: {
  taskId: string | null
  parentSnapshotId: string | null
  mode: '瘦身分段' | '风格转译'
  theoryHint: string
  prompt: string
  rawReply: string
  items: readonly 演化数组项[]
}): Promise<string | null> {
  if (参数.taskId === null) return null
  let 新快照id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  let 说明Parts = [参数.mode, ...(参数.theoryHint.trim() === '' ? [] : [参数.theoryHint.trim()])]
  let 说明 = `${新快照id}::${参数.parentSnapshotId ?? ''}@@${说明Parts.join(' · ')}`
  let 模拟参数: 迭代数组参数 = {
    taskId: 参数.taskId,
    parentSnapshotId: 参数.parentSnapshotId,
    aiId: 'OPENKODO',
    request: '',
    items: [...参数.items],
    mode: 参数.mode,
    theoryHint: 参数.theoryHint,
    instruction: '',
  }
  return await 追加迭代记录到存档(模拟参数, 参数.prompt, 参数.rawReply, 参数.items, null, 说明)
}

export async function 追加评审会话到存档(
  任务id: string | null,
  评审: {
    snapshotId: string
    step: number
    action: '初始评估' | '前进' | '回退' | '达标结束'
    score: number
    passed: boolean
    feedback: string
    prompt: string
    rawReply: string
  },
): Promise<void> {
  if (任务id === null) return
  let 现在 = new Date().toISOString()
  let 构造消息 = (序号: number): 写作消息 => ({
    序号,
    节点: '评审会话',
    角色: '系统',
    说明: `${评审.snapshotId}@@${评审.action}::${String(评审.score)}`,
    内容: JSON.stringify(评审),
    时间: 现在,
  })
  let 内存项 = 调试任务表.get(任务id)
  if (内存项 !== undefined) {
    内存项.消息 = [...内存项.消息, 构造消息(内存项.消息.length)]
  }
  let 存档 = await 读取单条调试存档(任务id)
  if (存档 === null) return
  let 新消息 = 构造消息(存档.messages.length)
  await 保存调试存档({ ...存档, messages: [...存档.messages, 新消息] }).catch((错误) => {
    console.error('[say-as][writing-debug] 追加评审会话失败:', 错误)
  })
  void 调试写作集线器.广播({ 动态: { task: 存档.task, newMessages: [新消息] } })
}

export async function 广播自动推演日志(任务id: string | null, 文本: string): Promise<void> {
  if (任务id === null) return
  let 任务 = 调试任务表.get(任务id)?.任务 ?? (await 读取单条调试存档(任务id))?.task
  if (任务 === undefined) return
  void 调试写作集线器.广播({
    动态: {
      task: 任务,
      newMessages: [
        { 序号: -1, 节点: '自动推演', 角色: '系统', 说明: '自动推演日志', 内容: 文本, 时间: new Date().toISOString() },
      ],
    },
  })
}

export async function 迭代调试数组(
  参数: 迭代数组参数,
): Promise<{ snapshotId: string | null; items: 演化数组项[]; text: string | null; prompt: string; rawReply: string }> {
  确保开发模式()
  let 结果 = await 执行数组迭代模型调用(参数)
  let snapshotId = await 追加迭代记录到存档(参数, 结果.prompt, 结果.rawReply, 结果.items, 结果.text, 结果.说明)
  return { snapshotId, items: 结果.items, text: 结果.text, prompt: 结果.prompt, rawReply: 结果.rawReply }
}
