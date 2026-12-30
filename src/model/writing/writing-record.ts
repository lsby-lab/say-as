import { z } from 'zod'
import { 理论搭配Schema } from './theory/theory-library'

export let 切入答案Schema = z.object({ 回答: z.string().min(1), 开头一瞥: z.string().min(1) }).strict()
export type 切入答案 = z.infer<typeof 切入答案Schema>

export let 切入回答Schema = z.object({ 答们: z.array(切入答案Schema).length(8) }).strict()

let 抽到Schema = z.number().int().nonnegative()
let 耗时表Schema = z.record(z.string(), z.number())

/** 从零写作时，每一步定下的东西；还没做到的为 null。抽签结果也存在这里，恢复时不重抽。 */
export let 新写记录Schema = z
  .object({
    种类: z.literal('新写'),
    搭配: 理论搭配Schema,
    切入: 切入回答Schema.extend({ 抽到: 抽到Schema }).nullable(),
    讲法: z.string().nullable(),
    安排: z.string().nullable(),
    已看过: z.boolean(),
    耗时: 耗时表Schema,
  })
  .strict()
export type 新写记录 = z.infer<typeof 新写记录Schema>

export let 修改记录Schema = z.object({ 种类: z.literal('修改'), 已看过: z.boolean(), 耗时: 耗时表Schema }).strict()
export type 修改记录 = z.infer<typeof 修改记录Schema>

export let 写作记录Schema = z.discriminatedUnion('种类', [新写记录Schema, 修改记录Schema])
export type 写作记录 = z.infer<typeof 写作记录Schema>
