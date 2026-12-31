import { z } from 'zod'

export let 自动演化数组项Schema: z.ZodType<string | unknown[]> = z.lazy(() =>
  z.union([z.string().min(1), z.array(自动演化数组项Schema).min(1)]),
)

export let 自动演化模型参数Schema = z
  .object({
    temperature: z.number().min(0).max(2).optional(),
    topP: z.number().min(0).max(1).optional(),
    maxTokens: z.number().int().positive().optional(),
    reasoningEffort: z.enum(['low', 'medium', 'high']).optional(),
  })
  .strict()

export let 自动演化请求Schema = z
  .object({
    taskId: z.string().min(1).nullable(),
    parentSnapshotId: z.string().min(1).nullable(),
    aiId: z.string().min(1),
    modelParams: 自动演化模型参数Schema.optional(),
    request: z.string().trim().min(1),
    items: z.array(自动演化数组项Schema).min(1),
    positiveTags: z.array(z.string().trim().min(1)).min(1),
    negativeTags: z.array(z.string().trim().min(1)),
    targetScore: z.number().int().min(1).max(100),
    maxSteps: z.number().int().min(1).max(12),
  })
  .strict()
export type 自动演化请求 = z.infer<typeof 自动演化请求Schema>

export let 自动演化步记录Schema = z
  .object({
    step: z.number().int().positive(),
    parentSnapshotId: z.string().nullable(),
    snapshotId: z.string().nullable(),
    mode: z.enum(['瘦身分段', '风格转译']),
    theoryHint: z.string(),
    targetIndex: z.number().int().nonnegative().nullable(),
    instruction: z.string(),
    decisionReason: z.string(),
    score: z.number().int().min(0).max(100),
    evalReason: z.string(),
    action: z.enum(['前进', '回退', '达标结束']),
  })
  .strict()
export type 自动演化步记录 = z.infer<typeof 自动演化步记录Schema>

export let 自动演化结果Schema = z
  .object({
    initialScore: z.number().int().min(0).max(100),
    initialReason: z.string(),
    bestSnapshotId: z.string().nullable(),
    bestScore: z.number().int().min(0).max(100),
    bestItems: z.array(自动演化数组项Schema),
    steps: z.array(自动演化步记录Schema),
  })
  .strict()
export type 自动演化结果 = z.infer<typeof 自动演化结果Schema>
