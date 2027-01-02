import { Kysely, type Selectable } from 'kysely'
import { 集线器模型 } from '../../model/hub/hub-model'
import {
  写作演化记录Schema,
  写作演化运行器,
  反向标签预设组,
  正向标签预设组,
  type 写作演化记录,
  type 写作演化进度,
  type 步骤进度,
} from '../../model/writing/index'
import {
  写作任务Schema,
  写作任务摘要Schema,
  写作任务状态,
  写作流程Schema,
  写作消息Schema,
  启动写作参数,
  重置运行中节点,
  type 写作任务,
  type 写作任务摘要,
  type 写作任务类型,
  type 写作动态,
  type 写作流程,
  type 写作消息,
  type 写作结束,
} from '../../model/writing/task/writing-task-contract'
import type { DB, writing_task } from '../../types/db'
import { 任务主动停止错误, 智能体作答台 } from './writing-agent-desk'
import { 构造稿件版本历史, 读取稿件版本历史 } from './writing-draft-history'
import { 获得写作任务运行环境 } from './writing-task-environment'

let 列表最大条数 = 50
let 中断说明 = '运行这次任务的页面或服务已经关闭，任务尚未完成，可以继续。'
let 摘要列 = ['id', 'request', 'previous_task_id', 'status', 'created_at', 'elapsed_ms'] as const

/** 任务每次变化都会广播完整的任务和新增的消息；监听方按用户 id 过滤。 */
export let 写作任务集线器 = new 集线器模型<{ 用户id: string; 动态: 写作动态 }>()

let 活跃任务表 = new Map<string, 写作任务>()
let 活跃消息表 = new Map<string, readonly 写作消息[]>()
let 作答台表 = new Map<string, 智能体作答台>()
let 停下运行表 = new Map<string, 停下运行>()

type 任务存档 = Readonly<{ 任务: 写作任务; 记录: 写作演化记录 | null; 消息: readonly 写作消息[] }>

/** 停止记录后续进度，并交出此刻的完整存档；写作已经得出结果时返回 null，结果照常保存。 */
type 停下运行 = () => 任务存档 | null

type 摘要行 = Pick<Selectable<writing_task>, (typeof 摘要列)[number]>

function 转为ISO时间(值: string | Date): string {
  return typeof 值 === 'string' ? 值 : 值.toISOString()
}

function 转为摘要(行: 摘要行): 写作任务摘要 {
  return 写作任务摘要Schema.parse({
    id: 行.id,
    request: 行.request,
    previousTaskId: 行.previous_task_id,
    status: 行.status,
    createdAt: 转为ISO时间(行.created_at),
    elapsedMs: 行.elapsed_ms,
  })
}

/** 步骤一步接一步，每一步都用到前一步的结果。 */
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

/** 运行任务的页面或进程已经消失时，把仍标着运行中的任务改为未完成。 */
async function 标记未完成任务(数据库: Kysely<DB>, 用户id: string): Promise<void> {
  let 运行中 = await 数据库
    .selectFrom('writing_task')
    .select(['id', 'flow'])
    .where('user_id', '=', 用户id)
    .where('status', '=', '运行中')
    .execute()
  if (运行中.length === 0) return
  let 存活 = await 获得写作任务运行环境().取运行中任务id()
  for (let 行 of 运行中) {
    if (存活.has(行.id) === true) continue
    let 流程 = 行.flow === null ? null : JSON.stringify(重置运行中节点(写作流程Schema.parse(JSON.parse(行.flow))))
    await 数据库
      .updateTable('writing_task')
      .set({ status: '未完成', flow: 流程, error: 中断说明, updated_at: new Date().toISOString() })
      .where('id', '=', 行.id)
      .where('status', '=', '运行中')
      .execute()
  }
}

export async function 列出写作任务(数据库: Kysely<DB>, 用户id: string, 状态?: 写作任务状态): Promise<写作任务摘要[]> {
  await 标记未完成任务(数据库, 用户id)
  let 查询 = 数据库.selectFrom('writing_task').select(摘要列).where('user_id', '=', 用户id)
  if (状态 !== undefined) 查询 = 查询.where('status', '=', 状态)
  let 行列表 = await 查询.orderBy('created_at', 'desc').limit(列表最大条数).execute()
  return 行列表.map(转为摘要)
}

export async function 读取写作任务(数据库: Kysely<DB>, 用户id: string, 任务id: string): Promise<写作任务 | null> {
  await 标记未完成任务(数据库, 用户id)
  let 行 = await 数据库
    .selectFrom('writing_task')
    .select([...摘要列, 'flow', 'text', 'error', 'ir'])
    .where('id', '=', 任务id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) return null
  // 后台保存排在接口之后，内存中的进度比数据库新。
  let 活跃 = 活跃任务表.get(任务id)
  if (活跃 !== undefined) return 活跃
  return 写作任务Schema.parse({
    ...转为摘要(行),
    flow: 行.flow === null ? null : 写作流程Schema.parse(JSON.parse(行.flow)),
    text: 行.text,
    error: 行.error,
    draftHistory: 读取稿件版本历史(行.ir),
  })
}

/** 按先后返回任务的全部往来消息；调用前须确认任务属于当前用户。 */
export async function 读取写作消息(数据库: Kysely<DB>, 任务id: string): Promise<写作消息[]> {
  let 活跃 = 活跃消息表.get(任务id)
  if (活跃 !== undefined) return [...活跃]
  let 行列表 = await 数据库
    .selectFrom('writing_task_message')
    .select(['seq', 'node_name', 'role', 'note', 'content', 'created_at'])
    .where('task_id', '=', 任务id)
    .orderBy('seq')
    .execute()
  return 行列表.map((行) =>
    写作消息Schema.parse({
      序号: 行.seq,
      节点: 行.node_name,
      角色: 行.role,
      说明: 行.note,
      内容: 行.content,
      时间: 转为ISO时间(行.created_at),
    }),
  )
}

export async function 删除写作任务(数据库: Kysely<DB>, 用户id: string, 任务id: string): Promise<void> {
  let 任务 = await 读取写作任务(数据库, 用户id, 任务id)
  if (任务 === null) throw new Error('没有找到这个写作任务')
  if (任务.status === '运行中') throw new Error('任务还在运行，暂停或结束后才能删除')
  await 数据库.deleteFrom('writing_task_message').where('task_id', '=', 任务id).execute()
  await 数据库.deleteFrom('writing_task').where('id', '=', 任务id).where('user_id', '=', 用户id).execute()
}

async function 读取上次正文(数据库: Kysely<DB>, 用户id: string, 任务id: string): Promise<string> {
  let 行 = await 数据库
    .selectFrom('writing_task')
    .select(['status', 'text'])
    .where('id', '=', 任务id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) throw new Error('没有找到要接着修改的写作任务')
  if (行.status !== '成功' || 行.text === null) throw new Error('要接着修改的任务还没有成稿')
  return 行.text
}

/** 要在哪篇稿件上修改；从零开始写时为 null。 */
async function 取得原正文(
  数据库: Kysely<DB>,
  用户id: string,
  来源: Readonly<{ previousTaskId: string | null; existingText: string | null }>,
): Promise<string | null> {
  if (来源.previousTaskId !== null) return await 读取上次正文(数据库, 用户id, 来源.previousTaskId)
  return 来源.existingText
}

/** 任务已经结束时返回 null；调用前须确认任务属于当前用户。 */
export function 获得智能体作答台(任务id: string): 智能体作答台 | null {
  return 作答台表.get(任务id) ?? null
}

/**
 * 登记任务后立即返回，写作在后台继续：每一步的提问放上作答台，由外部智能体作答。
 * 进度通过写作任务集线器送出，同时存入数据库。
 */
export async function 启动写作任务(
  数据库: Kysely<DB>,
  用户id: string,
  参数: 启动写作参数,
): Promise<{ 任务: 写作任务; 作答台: 智能体作答台 }> {
  let 原正文 = await 取得原正文(数据库, 用户id, 参数)
  let 任务类型: 写作任务类型 = 参数.taskType ?? (原正文 === null ? '新写' : '重写')
  let 正向标签 = 参数.positiveTags ?? [...(正向标签预设组[0]?.标签列表 ?? ['平实克制表达'])]
  let 反向标签 = 参数.negativeTags ?? [...(反向标签预设组[0]?.标签列表 ?? [])]
  let 目标分数 = 参数.targetScore ?? 85
  let 最大步数 = 参数.maxSteps ?? 6
  let 作答台 = new 智能体作答台()
  let 现在 = new Date().toISOString()
  let 任务: 写作任务 = {
    id: globalThis.crypto.randomUUID(),
    request: 参数.request,
    previousTaskId: 参数.previousTaskId,
    status: '运行中',
    createdAt: 现在,
    elapsedMs: null,
    flow: null,
    text: null,
    error: null,
  }

  await new Promise<void>((完成登记, 登记失败) => {
    获得写作任务运行环境()
      .持有运行权(任务.id, async (): Promise<void> => {
        await 数据库
          .insertInto('writing_task')
          .values({
            id: 任务.id,
            created_at: 现在,
            updated_at: 现在,
            user_id: 用户id,
            request: 任务.request,
            previous_task_id: 任务.previousTaskId,
            existing_text: 参数.existingText,
            status: 任务.status,
          })
          .execute()
        活跃任务表.set(任务.id, 任务)
        活跃消息表.set(任务.id, [])
        作答台表.set(任务.id, 作答台)
        完成登记()
        try {
          await 运行并记录(用户id, 任务, 作答台, {
            原正文,
            任务类型,
            正向标签,
            反向标签,
            目标分数,
            最大步数,
            接着: null,
          })
        } finally {
          停下运行表.delete(任务.id)
          活跃任务表.delete(任务.id)
          活跃消息表.delete(任务.id)
          作答台表.delete(任务.id)
        }
      })
      .catch((错误: unknown): void => {
        console.error('[say-as][writing-task] 写作任务异常结束:', 错误)
        登记失败(错误)
      })
  })
  return { 任务, 作答台 }
}

export async function 暂停写作任务(数据库: Kysely<DB>, 用户id: string, 任务id: string): Promise<写作任务> {
  let 任务 = await 读取写作任务(数据库, 用户id, 任务id)
  if (任务 === null) throw new Error('没有找到这个写作任务')
  if (任务.status !== '运行中') throw new Error(`任务当前处于「${任务.status}」状态，只有运行中的任务才能暂停`)
  let 停下 = 停下运行表.get(任务id)
  if (停下 === undefined) throw new Error('任务正在另一个页面中运行，请在那个页面暂停')
  let 存档 = 停下()
  if (存档 === null) throw new Error('任务刚刚结束，不需要暂停')
  let 作答台 = 作答台表.get(任务id)
  try {
    // 纯前端的暂停请求持有数据库锁，因此直接用自己的句柄写入，不能等后台写库。
    await 写入任务(数据库, 存档)
  } finally {
    停下运行表.delete(任务id)
    作答台表.delete(任务id)
    活跃任务表.delete(任务id)
    活跃消息表.delete(任务id)
    作答台?.停止()
  }
  void 写作任务集线器.广播({ 用户id, 动态: { task: 存档.任务, newMessages: [] } })
  return 存档.任务
}

export async function 恢复写作任务(
  数据库: Kysely<DB>,
  用户id: string,
  任务id: string,
): Promise<{ 任务: 写作任务; 作答台: 智能体作答台 }> {
  let 任务 = await 读取写作任务(数据库, 用户id, 任务id)
  if (任务 === null) throw new Error('没有找到这个写作任务')
  if (任务.status === '运行中') {
    let 已有作答台 = 作答台表.get(任务id)
    if (已有作答台 !== undefined) return { 任务, 作答台: 已有作答台 }
  }
  if (任务.status !== '未完成' && 任务.status !== '失败') {
    throw new Error(`任务当前处于「${任务.status}」状态，只有未完成或失败的任务才能恢复`)
  }

  let 行 = await 数据库
    .selectFrom('writing_task')
    .select(['ir', 'existing_text'])
    .where('id', '=', 任务id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) throw new Error('没有找到这个写作任务')
  let 旧记录 = 行.ir === null ? null : 写作演化记录Schema.safeParse(JSON.parse(行.ir))
  if (旧记录?.success === false) throw new Error('这个任务是用旧的写作流程做的，不能接着写，请重新开始一个')
  let 记录 = 旧记录?.data ?? null
  let 原正文 = await 取得原正文(数据库, 用户id, { previousTaskId: 任务.previousTaskId, existingText: 行.existing_text })
  let 历史消息 = await 读取写作消息(数据库, 任务id)
  let 恢复后任务: 写作任务 = { ...任务, status: '运行中', error: null }
  // 接着原来的编号，避免暂停前迟到的回答被当成别的步骤的回答。
  let 作答台 = new 智能体作答台(历史消息.filter((消息) => 消息.角色 === '回答').length)

  await new Promise<void>((完成登记, 登记失败) => {
    获得写作任务运行环境()
      .持有运行权(任务id, async (): Promise<void> => {
        await 数据库
          .updateTable('writing_task')
          .set({ status: '运行中', error: null, updated_at: new Date().toISOString() })
          .where('id', '=', 任务id)
          .where('user_id', '=', 用户id)
          .execute()
        活跃任务表.set(任务id, 恢复后任务)
        活跃消息表.set(任务id, 历史消息)
        作答台表.set(任务id, 作答台)
        完成登记()
        try {
          await 运行并记录(用户id, 恢复后任务, 作答台, {
            原正文,
            任务类型: 记录?.taskType ?? (原正文 === null ? '新写' : '重写'),
            正向标签: 记录?.positiveTags ?? [...(正向标签预设组[0]?.标签列表 ?? ['平实克制表达'])],
            反向标签: 记录?.negativeTags ?? [...(反向标签预设组[0]?.标签列表 ?? [])],
            目标分数: 记录?.targetScore ?? 85,
            最大步数: 记录?.maxSteps ?? 6,
            接着: { 记录, 正文: 任务.text, 历史消息, 已用毫秒: 任务.elapsedMs ?? 0 },
          })
        } finally {
          停下运行表.delete(任务id)
          活跃任务表.delete(任务id)
          活跃消息表.delete(任务id)
          作答台表.delete(任务id)
        }
      })
      .catch((错误: unknown): void => {
        console.error('[say-as][writing-task] 恢复写作任务异常结束:', 错误)
        登记失败(错误)
      })
  })
  return { 任务: 恢复后任务, 作答台 }
}

function 转为展示消息({ 新消息 }: 写作演化进度, 序号: number): 写作消息[] {
  if (新消息 === null) return []
  let { 阶段, 角色, 说明, 内容, 时间 } = 新消息
  return [{ 序号, 节点: 阶段, 角色, 说明: 说明 === '' ? null : 说明, 内容, 时间 }]
}

type 运行选项 = Readonly<{
  原正文: string | null
  任务类型: 写作任务类型
  正向标签: readonly string[]
  反向标签: readonly string[]
  目标分数: number
  最大步数: number
  /** 从停下的地方接着写；重新开始时为 null。 */
  接着: Readonly<{
    /** 还没开始第一步就停下时为 null。 */
    记录: 写作演化记录 | null
    正文: string | null
    历史消息: readonly 写作消息[]
    已用毫秒: number
  }> | null
}>

async function 运行并记录(
  用户id: string,
  初始任务: 写作任务,
  作答台: 智能体作答台,
  { 原正文, 任务类型, 正向标签, 反向标签, 目标分数, 最大步数, 接着 }: 运行选项,
): Promise<void> {
  let 当前 = 初始任务
  let 开始 = Date.now()
  let 耗时基数 = 接着?.已用毫秒 ?? 0
  let 全部消息: readonly 写作消息[] = 接着?.历史消息 ?? []
  let 广播 = (新消息: 写作消息[]): void => {
    全部消息 = [...全部消息, ...新消息]
    活跃任务表.set(当前.id, 当前)
    活跃消息表.set(当前.id, 全部消息)
    void 写作任务集线器.广播({ 用户id, 动态: { task: 当前, newMessages: 新消息 } })
  }
  广播([])

  let 最新记录: 写作演化记录 | null = 接着?.记录 ?? null
  let 已停下 = false
  let 已得出结果 = false
  let 计算耗时 = (): number => 耗时基数 + (Date.now() - 开始)

  let 已存条数 = 全部消息.length
  let 保存 = async (任务: 写作任务): Promise<void> => {
    let 目标条数 = 全部消息.length
    let 存档 = { 任务, 记录: 最新记录, 消息: 全部消息.slice(已存条数, 目标条数) }
    await 获得写作任务运行环境().后台访问数据库(async (数据库): Promise<void> => {
      // 等待数据库期间任务可能已被暂停，暂停时存下的才是最新进度
      await 写入任务(数据库, 存档, () => 已停下 === false)
    })
    已存条数 = 目标条数
  }

  停下运行表.set(当前.id, () => {
    if (已得出结果 === true) return null
    已停下 = true
    let 流程 = 当前.flow === null ? null : 重置运行中节点(当前.flow)
    return {
      任务: { ...当前, status: '未完成', flow: 流程, error: null, elapsedMs: 计算耗时() },
      记录: 最新记录,
      消息: 全部消息.slice(已存条数),
    }
  })

  // 进度变化可能快于数据库写入，排队时只保存最新的一份。
  let 保存队列: Promise<void> = Promise.resolve()
  let 最新批次 = 0
  let 保存进度 = (): void => {
    let 批次 = ++最新批次
    保存队列 = 保存队列.then(async (): Promise<void> => {
      if (批次 !== 最新批次 || 已停下 === true) return
      try {
        await 保存(当前)
      } catch (错误) {
        // 中途进度只用于展示与恢复；最终结果保存失败时会明确报错。
        console.error('[say-as][writing-task] 保存进度失败:', 错误)
      }
    })
  }

  let 结束: 写作结束
  try {
    let 运行器 = new 写作演化运行器({ 作答方: (请求): Promise<string> => 作答台.作答(请求) })
    let 结果 = await 运行器.运行({
      需求: 当前.request,
      任务类型,
      原正文,
      正向标签,
      反向标签,
      目标分数,
      最大步数,
      恢复: 接着 === null || 接着.记录 === null ? null : { 记录: 接着.记录, 正文: 接着.正文 },
      进度回调: (进度): void => {
        if (已停下 === true) return
        最新记录 = 进度.记录
        当前 = {
          ...当前,
          flow: 转为展示流程(进度.步骤列表),
          text: 进度.正文,
          draftHistory: 构造稿件版本历史(进度.记录, 进度.待评审稿),
        }
        广播(转为展示消息(进度, 全部消息.length))
        保存进度()
      },
    })
    最新记录 = 结果.记录
    结束 = { status: '成功', text: 结果.text, error: null }
  } catch (错误) {
    if (错误 instanceof 任务主动停止错误) {
      // 进度已由暂停请求存好
      作答台.宣布结束({ status: '未完成', text: null, error: null })
      return
    }
    console.error('[say-as][writing-task] 写作失败:', 错误)
    // 已经写出的正文留着，继续任务时从它接着写
    结束 = { status: '失败', text: 当前.text, error: 错误 instanceof Error ? 错误.message : String(错误) }
  }

  已得出结果 = true
  // 智能体的提交请求可能正占着数据库锁等待结果，因此先宣布结束再存库。
  作答台.宣布结束(结束)
  await 保存队列
  let 完成任务: 写作任务 = { ...当前, ...结束, elapsedMs: 计算耗时() }
  try {
    await 保存(完成任务)
    当前 = 完成任务
  } catch (错误) {
    let 原因 = 错误 instanceof Error ? 错误.message : String(错误)
    当前 = { ...完成任务, status: '失败', error: `结果没能存入数据库，刷新后会丢失，请先复制正文：${原因}` }
    console.error('[say-as][writing-task] 保存结果失败:', 错误)
  }
  广播([])
}

async function 写入任务(
  数据库: Kysely<DB>,
  { 任务, 记录, 消息 }: 任务存档,
  仍需写入: () => boolean = () => true,
): Promise<void> {
  if (仍需写入() === false) return
  if (消息.length > 0) {
    await 数据库
      .insertInto('writing_task_message')
      .values(
        消息.map((项) => ({
          task_id: 任务.id,
          seq: 项.序号,
          created_at: 项.时间,
          node_name: 项.节点,
          role: 项.角色,
          note: 项.说明,
          content: 项.内容,
        })),
      )
      // 上次保存可能只写成了消息，重试时跳过已有的
      .onConflict((冲突) => 冲突.columns(['task_id', 'seq']).doNothing())
      .execute()
    if (仍需写入() === false) return
  }
  await 数据库
    .updateTable('writing_task')
    .set({
      updated_at: new Date().toISOString(),
      status: 任务.status,
      flow: 任务.flow === null ? null : JSON.stringify(任务.flow),
      text: 任务.text,
      ir: 记录 === null ? null : JSON.stringify(记录),
      error: 任务.error,
      elapsed_ms: 任务.elapsedMs,
    })
    .where('id', '=', 任务.id)
    .where('status', '=', '运行中')
    .execute()
}
