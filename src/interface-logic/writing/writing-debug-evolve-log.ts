import { 获得调试AI配置 } from '../../global/env/env'
import { type 自动演化请求 } from '../../model/writing/index'
import { type 演化动作 } from '../../model/writing/runtime/iterate-prompts'
import { type 写作消息 } from '../../model/writing/task/writing-task-contract'
import { type 演化数组项, type 迭代数组参数 } from './writing-debug-iterate'
import { 广播调试动态, 获取内存调试项, 追加迭代记录到存档 } from './writing-debug-logic'
import { 保存调试存档, 读取单条调试存档, type 自动演化运行记录, type 调试元信息 } from './writing-debug-store'

export async function 追加操作快照到存档(参数: {
  taskId: string | null
  parentSnapshotId: string | null
  mode: 演化动作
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

export async function 记录自动演化参数到存档(参数: 自动演化请求): Promise<void> {
  if (参数.taskId === null) return
  let 配置 = 获得调试AI配置(参数.aiId)
  let 运行记录: 自动演化运行记录 = {
    aiId: 配置.id,
    model: 配置.model,
    baseUrl: 配置.baseUrl,
    modelParams: 参数.modelParams ?? {},
    positiveTags: [...参数.positiveTags],
    negativeTags: [...参数.negativeTags],
    targetScore: 参数.targetScore,
    maxSteps: 参数.maxSteps,
    parentSnapshotId: 参数.parentSnapshotId,
    startedAt: new Date().toISOString(),
  }
  let 内存项 = 获取内存调试项(参数.taskId)
  if (内存项 !== undefined) {
    内存项.元信息 = { ...内存项.元信息, autoEvolveRuns: [...(内存项.元信息.autoEvolveRuns ?? []), 运行记录] }
  }
  let 存档 = await 读取单条调试存档(参数.taskId)
  if (存档 === null || 存档.meta === undefined) return
  let 新元信息: 调试元信息 = { ...存档.meta, autoEvolveRuns: [...(存档.meta.autoEvolveRuns ?? []), 运行记录] }
  await 保存调试存档({ ...存档, meta: 新元信息 }).catch((错误) => {
    console.error('[say-as][writing-debug] 记录自动演化参数失败:', 错误)
  })
}

export async function 保存自动演化系统提示词到存档(
  任务id: string | null,
  提示词: { operatorSystemPrompt: string; judgeSystemPrompt: string },
): Promise<void> {
  if (任务id === null) return
  let 更新运行列表 = (列表: readonly 自动演化运行记录[] | undefined): 自动演化运行记录[] | undefined => {
    if (列表 === undefined || 列表.length === 0) return undefined
    let 最后下标 = 列表.length - 1
    return 列表.map((项, 下标) => (下标 === 最后下标 ? { ...项, ...提示词 } : 项))
  }
  let 内存项 = 获取内存调试项(任务id)
  if (内存项 !== undefined) {
    let 更新后 = 更新运行列表(内存项.元信息.autoEvolveRuns)
    if (更新后 !== undefined) 内存项.元信息 = { ...内存项.元信息, autoEvolveRuns: 更新后 }
  }
  let 存档 = await 读取单条调试存档(任务id)
  if (存档 === null || 存档.meta === undefined) return
  let 新列表 = 更新运行列表(存档.meta.autoEvolveRuns)
  if (新列表 === undefined) return
  await 保存调试存档({ ...存档, meta: { ...存档.meta, autoEvolveRuns: 新列表 } }).catch((错误) => {
    console.error('[say-as][writing-debug] 保存自动演化系统提示词失败:', 错误)
  })
}

export async function 追加评审会话到存档(
  任务id: string | null,
  评审: {
    snapshotId: string
    step: number
    action: '初始评估' | '前进' | '回退' | '达标结束'
    score: number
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
  let 内存项 = 获取内存调试项(任务id)
  if (内存项 !== undefined) {
    内存项.消息 = [...内存项.消息, 构造消息(内存项.消息.length)]
  }
  let 存档 = await 读取单条调试存档(任务id)
  if (存档 === null) return
  let 新消息 = 构造消息(存档.messages.length)
  await 保存调试存档({ ...存档, messages: [...存档.messages, 新消息] }).catch((错误) => {
    console.error('[say-as][writing-debug] 追加评审会话失败:', 错误)
  })
  广播调试动态({ task: 存档.task, newMessages: [新消息] })
}

export async function 广播自动推演日志(任务id: string | null, 文本: string): Promise<void> {
  if (任务id === null) return
  let 任务 = 获取内存调试项(任务id)?.任务 ?? (await 读取单条调试存档(任务id))?.task
  if (任务 === undefined) return
  广播调试动态({
    task: 任务,
    newMessages: [
      { 序号: -1, 节点: '自动推演', 角色: '系统', 说明: '自动推演日志', 内容: 文本, 时间: new Date().toISOString() },
    ],
  })
}
