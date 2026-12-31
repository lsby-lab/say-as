import type { z } from 'zod'
import type { 节点产物 } from '../runtime/writing-record'
import type { 做法方面, 岗位, 理论搭配 } from '../theory/theory-library'

export type 节点上下文 = Readonly<{
  需求: string
  原正文: string | null
  当前正文: string | null
  搭配: 理论搭配 | null
  种子词: string | null
  取维度做法: (方面列表: readonly 做法方面[]) => string
  取理论提示: (岗位: 岗位) => string
  取理论出处: (岗位: 岗位) => string
  取产物: (节点名称: string) => 节点产物 | undefined
  取抽中项: (节点名称: string) => string
  取文本产物: (节点名称: string) => string
}>

export type 节点执行方式 =
  | Readonly<{ 类型: '抽签'; 候选数: number }>
  | Readonly<{ 类型: '文本'; 清理?: (原文: string) => string }>
  | Readonly<{ 类型: 'JSON'; 模式: z.ZodTypeAny; 格式化?: (结果: unknown) => string }>
  | Readonly<{ 类型: '改写'; 原文来源: (上下文: 节点上下文) => string }>

export type 流水线节点 = Readonly<{
  名称: string
  用途: string
  关联维度: readonly 岗位[]
  执行方式: 节点执行方式
  /** 标记该节点的输出作为最终成稿正文。 */
  是成稿?: boolean
  是否跳过?: (上下文: 节点上下文) => boolean
  构建提问: (上下文: 节点上下文) => string
  构建参数?: (上下文: 节点上下文, 产物: 节点产物 | undefined) => Record<string, unknown>
  构建日志说明?: (上下文: 节点上下文) => string
}>

export type 流水线 = Readonly<{ 名称: '新写' | '修改'; 需要维度: boolean; 节点列表: readonly 流水线节点[] }>
