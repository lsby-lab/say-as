import {
  写作运行器,
  type 上次写作,
  type 写作IR,
  type 写作进度快照,
  type 写作流程 as 引擎流程,
} from '@lsby/writing-style-benchmark-ir-pipeline'
import { Kysely, type Selectable } from 'kysely'
import { z } from 'zod'
import { 集线器模型 } from '../../model/hub/hub-model'
import {
  停下流程,
  写作任务Schema,
  写作任务摘要Schema,
  写作流程Schema,
  写作消息Schema,
  启动写作参数,
  type 写作任务,
  type 写作任务摘要,
  type 写作动态,
  type 写作流程,
  type 写作消息,
  type 写作结束,
} from '../../model/writing/writing-task-contract'
import type { DB, writing_task } from '../../types/db'
import { 智能体作答台 } from './writing-agent-desk'
import { 获得写作任务运行环境 } from './writing-task-environment'

let 列表最大条数 = 50
let 中断说明 = '运行这次任务的页面或服务已经关闭，任务没有写完。可以重新发起。'
let 摘要列 = ['id', 'request', 'previous_task_id', 'status', 'created_at', 'elapsed_ms'] as const

// 中间表示由写作引擎产出并原样交还给它，这里只确认取出来的是对象。
let 中间表示Schema = z.custom<写作IR>((值) => typeof 值 === 'object' && 值 !== null && Array.isArray(值) === false)

/** 任务每次变化都会广播完整的任务和新增的消息；监听方按用户 id 过滤。 */
export let 写作任务集线器 = new 集线器模型<{ 用户id: string; 动态: 写作动态 }>()

let 活跃任务表 = new Map<string, 写作任务>()
let 活跃消息表 = new Map<string, readonly 写作消息[]>()
let 作答台表 = new Map<string, 智能体作答台>()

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

function 转为展示流程(流程: 引擎流程): 写作流程 {
  return 写作流程Schema.parse({
    节点列表: 流程.节点列表.map((节点) => ({ ...节点, 参数: JSON.stringify(节点.参数, null, 2) })),
    边列表: 流程.边列表,
  })
}

/** 运行任务的页面或进程已经消失时，把仍标着运行中的任务改为已中断。 */
async function 标记中断任务(数据库: Kysely<DB>, 用户id: string): Promise<void> {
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
    let 流程 = 行.flow === null ? null : JSON.stringify(停下流程(写作流程Schema.parse(JSON.parse(行.flow))))
    await 数据库
      .updateTable('writing_task')
      .set({ status: '已中断', flow: 流程, error: 中断说明, updated_at: new Date().toISOString() })
      .where('id', '=', 行.id)
      .where('status', '=', '运行中')
      .execute()
  }
}

export async function 列出写作任务(数据库: Kysely<DB>, 用户id: string): Promise<写作任务摘要[]> {
  await 标记中断任务(数据库, 用户id)
  let 行列表 = await 数据库
    .selectFrom('writing_task')
    .select(摘要列)
    .where('user_id', '=', 用户id)
    .orderBy('created_at', 'desc')
    .limit(列表最大条数)
    .execute()
  return 行列表.map(转为摘要)
}

export async function 读取写作任务(数据库: Kysely<DB>, 用户id: string, 任务id: string): Promise<写作任务 | null> {
  await 标记中断任务(数据库, 用户id)
  let 行 = await 数据库
    .selectFrom('writing_task')
    .select([...摘要列, 'flow', 'text', 'error'])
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
  if (任务.status === '运行中') throw new Error('任务还在运行，结束后才能删除')
  await 数据库.deleteFrom('writing_task_message').where('task_id', '=', 任务id).execute()
  await 数据库.deleteFrom('writing_task').where('id', '=', 任务id).where('user_id', '=', 用户id).execute()
}

async function 读取上次写作(数据库: Kysely<DB>, 用户id: string, 任务id: string): Promise<上次写作> {
  let 行 = await 数据库
    .selectFrom('writing_task')
    .select(['status', 'text', 'final_ir'])
    .where('id', '=', 任务id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) throw new Error('没有找到要接着修改的写作任务')
  if (行.status !== '成功' || 行.text === null) throw new Error('要接着修改的任务还没有成稿')
  return { 正文: 行.text, 最终IR: 行.final_ir === null ? null : 中间表示Schema.parse(JSON.parse(行.final_ir)) }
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
  let 上次 = 参数.previousTaskId === null ? undefined : await 读取上次写作(数据库, 用户id, 参数.previousTaskId)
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
            status: 任务.status,
          })
          .execute()
        活跃任务表.set(任务.id, 任务)
        活跃消息表.set(任务.id, [])
        作答台表.set(任务.id, 作答台)
        完成登记()
        try {
          await 运行并记录(用户id, 任务, 上次, 作答台)
        } finally {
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

/** 引擎每次给出整段对话，这里只取其中尚未记录的消息。 */
function 取新增消息(快照: 写作进度快照, 已有条数: number): 写作消息[] {
  if (快照.最新对话 === undefined) return []
  // 提问发出时，它所属的节点已处于运行中
  let 节点 = 快照.流程?.节点列表.find((项) => 项.状态 === '运行中')?.名称 ?? null
  return 快照.最新对话.消息列表.slice(已有条数).map((消息, 偏移): 写作消息 => {
    let 基本 = { 序号: 已有条数 + 偏移, 节点, 内容: 消息.内容, 时间: 消息.时间 }
    switch (消息.角色) {
      case 'system':
        return { ...基本, 角色: '系统', 说明: null }
      case 'user':
        return { ...基本, 角色: '提问', 说明: 消息.附加说明 ?? null }
      case 'assistant':
        // 引擎在这里附加的是模型用量，由智能体作答时没有意义
        return { ...基本, 角色: '回答', 说明: null }
    }
  })
}

async function 运行并记录(
  用户id: string,
  初始任务: 写作任务,
  上次: 上次写作 | undefined,
  作答台: 智能体作答台,
): Promise<void> {
  let 当前 = 初始任务
  let 开始 = Date.now()
  let 全部消息: readonly 写作消息[] = []
  let 广播 = (新消息: 写作消息[]): void => {
    全部消息 = [...全部消息, ...新消息]
    活跃任务表.set(当前.id, 当前)
    活跃消息表.set(当前.id, 全部消息)
    void 写作任务集线器.广播({ 用户id, 动态: { task: 当前, newMessages: 新消息 } })
  }
  广播([])

  let 已存条数 = 0
  let 保存 = async (任务: 写作任务, 最终IR: 写作IR | null): Promise<void> => {
    let 目标条数 = 全部消息.length
    await 保存任务(任务, 最终IR, 全部消息.slice(已存条数, 目标条数))
    已存条数 = 目标条数
  }

  // 进度变化可能快于数据库写入，排队时只保存最新的一份。
  let 保存队列: Promise<void> = Promise.resolve()
  let 最新批次 = 0
  let 保存进度 = (): void => {
    let 批次 = ++最新批次
    保存队列 = 保存队列.then(async (): Promise<void> => {
      if (批次 !== 最新批次) return
      try {
        await 保存(当前, null)
      } catch (错误) {
        // 中途进度只用于展示；最终结果保存失败时会明确报错。
        console.error('[say-as][writing-task] 保存进度失败:', 错误)
      }
    })
  }

  let 最终IR: 写作IR | null = null
  let 结束: 写作结束
  let 上个流程: unknown = null
  try {
    let 运行器 = new 写作运行器({
      作答: (请求): Promise<string> => 作答台.作答(请求),
      日志: (信息): void => console.info(信息),
    })
    let 结果 = await 运行器.运行(
      当前.request,
      (快照) => {
        let 新消息 = 取新增消息(快照, 全部消息.length)
        if (快照.流程 === 上个流程 && 新消息.length === 0) return
        if (快照.流程 !== null && 快照.流程 !== 上个流程) 当前 = { ...当前, flow: 转为展示流程(快照.流程) }
        上个流程 = 快照.流程
        广播(新消息)
        保存进度()
      },
      上次,
    )
    最终IR = 结果.最终IR
    结束 = { status: '成功', text: 结果.正文, error: null }
  } catch (错误) {
    console.error('[say-as][writing-task] 写作失败:', 错误)
    结束 = { status: '失败', text: null, error: 错误 instanceof Error ? 错误.message : String(错误) }
  }

  // 智能体的提交请求可能正占着数据库锁等待结果，因此先宣布结束再存库。
  作答台.宣布结束(结束)
  await 保存队列
  let 完成任务: 写作任务 = { ...当前, ...结束, elapsedMs: Date.now() - 开始 }
  try {
    await 保存(完成任务, 最终IR)
    当前 = 完成任务
  } catch (错误) {
    let 原因 = 错误 instanceof Error ? 错误.message : String(错误)
    当前 = { ...完成任务, status: '失败', error: `结果没能存入数据库，刷新后会丢失，请先复制正文：${原因}` }
    console.error('[say-as][writing-task] 保存结果失败:', 错误)
  }
  广播([])
}

async function 保存任务(任务: 写作任务, 最终IR: 写作IR | null, 新消息: readonly 写作消息[]): Promise<void> {
  await 获得写作任务运行环境().后台访问数据库(async (数据库) => {
    if (新消息.length > 0) {
      await 数据库
        .insertInto('writing_task_message')
        .values(
          新消息.map((消息) => ({
            task_id: 任务.id,
            seq: 消息.序号,
            created_at: 消息.时间,
            node_name: 消息.节点,
            role: 消息.角色,
            note: 消息.说明,
            content: 消息.内容,
          })),
        )
        // 上次保存可能只写成了消息，重试时跳过已有的
        .onConflict((冲突) => 冲突.columns(['task_id', 'seq']).doNothing())
        .execute()
    }
    await 数据库
      .updateTable('writing_task')
      .set({
        updated_at: new Date().toISOString(),
        status: 任务.status,
        flow: 任务.flow === null ? null : JSON.stringify(任务.flow),
        text: 任务.text,
        final_ir: 最终IR === null ? null : JSON.stringify(最终IR),
        error: 任务.error,
        elapsed_ms: 任务.elapsedMs,
      })
      .where('id', '=', 任务.id)
      .execute()
  })
}
