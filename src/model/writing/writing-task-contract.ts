import { z } from 'zod'

export let 写作任务状态Schema = z.enum(['运行中', '成功', '失败', '已中断'])
export type 写作任务状态 = z.infer<typeof 写作任务状态Schema>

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
    previousTaskId: z.string().nullable(),
    status: 写作任务状态Schema,
    createdAt: z.string(),
    elapsedMs: z.number().nullable(),
  })
  .strict()
export type 写作任务摘要 = z.infer<typeof 写作任务摘要Schema>

export let 写作任务Schema = 写作任务摘要Schema
  .extend({ flow: 写作流程Schema.nullable(), text: z.string().nullable(), error: z.string().nullable() })
  .strict()
export type 写作任务 = z.infer<typeof 写作任务Schema>

/** 写作引擎给出的最终结果。 */
export type 写作结束 = Pick<写作任务, 'status' | 'text' | 'error'>

export let 启动写作参数Schema = z
  .object({ request: z.string().trim().min(1), previousTaskId: z.string().min(1).nullable() })
  .strict()
export type 启动写作参数 = z.infer<typeof 启动写作参数Schema>

export function 取写作任务摘要(任务: 写作任务): 写作任务摘要 {
  let { flow: _流程, text: _正文, error: _错误, ...摘要 } = 任务
  return 摘要
}

/** 任务中途停下时，正在进行的那一步不会再有结果。 */
export function 停下流程(流程: 写作流程): 写作流程 {
  return { ...流程, 节点列表: 流程.节点列表.map((项) => (项.状态 === '运行中' ? { ...项, 状态: '失败' } : 项)) }
}

export function 统计流程进度(流程: 写作流程): { 已完成: number; 总数: number; 当前: string | null } {
  return {
    已完成: 流程.节点列表.filter((项) => 项.状态 === '完成').length,
    总数: 流程.节点列表.length,
    当前: 流程.节点列表.find((项) => 项.状态 === '运行中')?.名称 ?? null,
  }
}
