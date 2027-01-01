import { z } from 'zod'
import { 写作任务类型Schema } from '../task/writing-task-contract'

export type 演化数组项 = string | 演化数组项[]

export let 演化数组项Schema: z.ZodType<演化数组项> = z.lazy(() =>
  z.union([z.string().min(1), z.array(演化数组项Schema).min(1)]),
)

export let 写作演化步记录Schema = z
  .object({
    step: z.number().int().positive(),
    mode: z.enum(['瘦身分段', '风格转译']),
    theoryHint: z.string(),
    instruction: z.string(),
    score: z.number().int().min(0).max(100),
    feedback: z.string(),
    action: z.enum(['前进', '回退', '达标结束']),
    items: z.array(演化数组项Schema).min(1),
  })
  .strict()
export type 写作演化步记录 = z.infer<typeof 写作演化步记录Schema>

export let 写作演化记录Schema = z
  .object({
    taskType: 写作任务类型Schema,
    positiveTags: z.array(z.string().trim().min(1)).min(1),
    negativeTags: z.array(z.string().trim().min(1)),
    targetScore: z.number().int().min(1).max(100),
    maxSteps: z.number().int().min(1).max(12),
    initialItems: z.array(演化数组项Schema).min(1).nullable(),
    initialScore: z.number().int().min(0).max(100).nullable(),
    initialFeedback: z.string().nullable(),
    currentItems: z.array(演化数组项Schema).min(1).nullable(),
    currentScore: z.number().int().min(0).max(100).nullable(),
    currentFeedback: z.string().nullable(),
    bestItems: z.array(演化数组项Schema).min(1).nullable(),
    bestScore: z.number().int().min(0).max(100).nullable(),
    needAttachCurrent: z.boolean(),
    steps: z.array(写作演化步记录Schema),
  })
  .strict()
export type 写作演化记录 = z.infer<typeof 写作演化记录Schema>
