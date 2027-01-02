import { 雨天老街题目 } from './works/old-street'
import { 讲潮汐题目 } from './works/tide'
import { 为什么总累题目 } from './works/tired'

export type 演化节点 = {
  步骤名: string
  分数: number
  动作: string
  理论列表: string[]
  改动说明: string
  亮点列表: string[]
  扣分点列表: string[]
  正文段落: string[]
}

export type 模型演化对照 = { 作者标识: string; 作者名称: string; 节点列表: 演化节点[] }

export type 题目 = {
  标识: string
  名称: string
  提示词: string
  正向标签: string[]
  反向标签: string[]
  对照列表: 模型演化对照[]
}

export let 题目列表: 题目[] = [讲潮汐题目, 雨天老街题目, 为什么总累题目]
