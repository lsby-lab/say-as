import { z } from 'zod'
import { 未通过检查说明 } from './message-note'

export let 写作任务状态Schema = z.enum(['运行中', '未完成', '成功', '失败'])
export type 写作任务状态 = z.infer<typeof 写作任务状态Schema>

export let 写作任务类型Schema = z.enum(['新写', '重写', '修改'])
export type 写作任务类型 = z.infer<typeof 写作任务类型Schema>

export let 流程节点Schema = z
  .object({
    名称: z.string(),
    类型: z.string(),
    用途: z.string(),
    /** 供展示的参数文本。 */
    参数: z.string(),
    状态: z.enum(['等待', '运行中', '完成', '失败']),
    耗时毫秒: z.number().nullable(),
  })
  .strict()
export type 流程节点 = z.infer<typeof 流程节点Schema>

/** 模型规划出的流程图；节点按执行先后排列，边表示后一步要用到前一步的结果。 */
export let 写作流程Schema = z
  .object({ 节点列表: z.array(流程节点Schema), 边列表: z.array(z.object({ 从: z.string(), 到: z.string() }).strict()) })
  .strict()
export type 写作流程 = z.infer<typeof 写作流程Schema>

export let 写作任务摘要Schema = z
  .object({
    id: z.string(),
    request: z.string(),
    taskType: 写作任务类型Schema.optional(),
    existingText: z.string().nullable().optional(),
    previousTaskId: z.string().nullable(),
    status: 写作任务状态Schema,
    createdAt: z.string(),
    elapsedMs: z.number().nullable(),
  })
  .strict()
export type 写作任务摘要 = z.infer<typeof 写作任务摘要Schema>

let 稿件版本Schema = z
  .object({
    round: z.number().int().nonnegative(),
    text: z.string(),
    operation: z.object({ mode: z.string(), theory: z.string(), instruction: z.string() }).strict().nullable(),
    review: z
      .object({ score: z.number().int().min(0).max(100), feedback: z.string() })
      .strict()
      .nullable(),
    decision: z.enum(['前进', '回退', '达标结束']).nullable(),
  })
  .strict()
export type 稿件版本 = z.infer<typeof 稿件版本Schema>

let 写作版本历史Schema = z
  .object({
    targetScore: z.number().int().min(1).max(100),
    bestRound: z.number().int().nonnegative(),
    drafts: z.array(稿件版本Schema),
  })
  .strict()
export type 写作版本历史 = z.infer<typeof 写作版本历史Schema>

export let 写作任务Schema = 写作任务摘要Schema
  .extend({
    flow: 写作流程Schema.nullable(),
    text: z.string().nullable(),
    error: z.string().nullable(),
    draftHistory: 写作版本历史Schema.optional(),
  })
  .strict()
export type 写作任务 = z.infer<typeof 写作任务Schema>

/** 写作过程中与智能体往来的一条消息，内容为原文。 */
export let 写作消息Schema = z
  .object({
    /** 在任务内的先后，从 0 开始连续递增。 */
    序号: z.number().int().nonnegative(),
    /** 所属流程节点的名称；规划等不属于任何节点的消息为 null。 */
    节点: z.string().nullable(),
    角色: z.enum(['系统', '提问', '回答']),
    说明: z.string().nullable(),
    内容: z.string(),
    时间: z.string(),
  })
  .strict()
export type 写作消息 = z.infer<typeof 写作消息Schema>

/** 任务的最新状态，以及自上次变化以来新增的消息。 */
export let 写作动态Schema = z.object({ task: 写作任务Schema, newMessages: z.array(写作消息Schema) }).strict()
export type 写作动态 = z.infer<typeof 写作动态Schema>

/** 写作引擎给出的最终结果。 */
export type 写作结束 = Pick<写作任务, 'status' | 'text' | 'error'>

export let 启动写作参数Schema = z
  .object({
    request: z.string().trim().min(1),
    taskType: 写作任务类型Schema.optional(),
    /** 接着修改某次任务的稿件。 */
    previousTaskId: z.string().min(1).nullable(),
    /** 接着修改用户自己带来的稿件；与 previousTaskId 最多填一个。 */
    existingText: z.string().trim().min(1).nullable(),
    positiveTags: z.array(z.string().trim().min(1)).min(1).optional(),
    negativeTags: z.array(z.string().trim().min(1)).optional(),
    targetScore: z.number().int().min(1).max(100).optional(),
    maxSteps: z.number().int().min(1).max(12).optional(),
  })
  .strict()
  .refine((值) => 值.previousTaskId === null || 值.existingText === null, '不能同时指定之前的任务和现成的稿件')
export type 启动写作参数 = z.infer<typeof 启动写作参数Schema>

export function 取写作任务摘要(任务: 写作任务): 写作任务摘要 {
  let { flow: _流程, text: _正文, error: _错误, draftHistory: _版本历史, ...摘要 } = 任务
  return 摘要
}

/** 任务中途停下时，正在进行的那一步不会再有结果。 */
export function 停下流程(流程: 写作流程): 写作流程 {
  return { ...流程, 节点列表: 流程.节点列表.map((项) => (项.状态 === '运行中' ? { ...项, 状态: '失败' } : 项)) }
}

/** 任务暂停或取消时，把正在进行中的节点退回等待状态，便于之后继续。 */
export function 重置运行中节点(流程: 写作流程): 写作流程 {
  return { ...流程, 节点列表: 流程.节点列表.map((项) => (项.状态 === '运行中' ? { ...项, 状态: '等待' } : 项)) }
}

/**
 * 从往来消息中取出已经定下的问答，按先后排列。
 * 没通过检查的回答和还没答完的提问不算；恢复任务时会重新提出没答完的那一步，内容与之前相同。
 */
export function 提取已定问答(消息列表: readonly 写作消息[]): { 节点: string | null; 提问: string; 回答: string }[] {
  let 结果: { 节点: string | null; 提问: string; 回答: string }[] = []
  let 提问: 写作消息 | null = null
  let 回答: string | null = null
  for (let 消息 of 消息列表) {
    switch (消息.角色) {
      case '系统':
        break
      case '回答':
        回答 = 消息.内容
        break
      case '提问':
        if (消息.说明 === 未通过检查说明) {
          回答 = null
          break
        }
        // 提出了不同的问题，说明上一问的回答已被采用
        if (提问 !== null && 回答 !== null && 提问.内容 !== 消息.内容) {
          结果.push({ 节点: 提问.节点, 提问: 提问.内容, 回答 })
        }
        提问 = 消息
        回答 = null
        break
    }
  }
  return 结果
}

export function 统计流程进度(流程: 写作流程): { 已完成: number; 总数: number; 当前: string | null } {
  return {
    已完成: 流程.节点列表.filter((项) => 项.状态 === '完成').length,
    总数: 流程.节点列表.length,
    当前: 流程.节点列表.find((项) => 项.状态 === '运行中')?.名称 ?? null,
  }
}
