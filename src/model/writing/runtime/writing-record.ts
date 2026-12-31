import { z } from 'zod'
import { 理论搭配Schema } from '../theory/theory-library'

export let 抽签产物Schema = z
  .object({ 类型: z.literal('抽签'), 答们: z.array(z.string().min(1)), 抽到: z.number().int().nonnegative() })
  .strict()

export let 文本产物Schema = z.object({ 类型: z.literal('文本'), 内容: z.string() }).strict()

export let 节点产物Schema = z.discriminatedUnion('类型', [抽签产物Schema, 文本产物Schema])
export type 节点产物 = z.infer<typeof 节点产物Schema>

let 耗时表Schema = z.record(z.string(), z.number())

/** 通用写作记录：记录所用流水线、理论搭配、各节点产物及耗时；增删节点时结构无需改动。 */
export let 写作记录Schema = z
  .object({
    流水线: z.enum(['新写', '修改']),
    搭配: 理论搭配Schema.nullable(),
    种子词: z.string().nullable(),
    产物表: z.record(z.string(), 节点产物Schema),
    耗时: 耗时表Schema,
  })
  .strict()

export type 写作记录 = z.infer<typeof 写作记录Schema>

export function 取抽签选中项(产物: 节点产物 | undefined, 节点名称: string): string {
  if (产物 === undefined || 产物.类型 !== '抽签') {
    throw new Error(`节点「${节点名称}」还没有抽签结果`)
  }
  let 选中 = 产物.答们[产物.抽到]
  if (选中 === undefined) {
    throw new Error(`节点「${节点名称}」抽签索引越界：${String(产物.抽到)}`)
  }
  return 选中
}

export function 取文本内容(产物: 节点产物 | undefined, 节点名称: string): string {
  if (产物 === undefined || 产物.类型 !== '文本') {
    throw new Error(`节点「${节点名称}」还没有文本结果`)
  }
  return 产物.内容
}
