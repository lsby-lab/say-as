import { 从文本提取工具调用, 从文本提取结果, 流式请求, type 消息 } from '@lsby/ai-call'
import type OpenAI from 'openai'
import type { z } from 'zod'

let 工具名 = 'submit_result'

function 解析工具参数文本(文本: string): unknown {
  return JSON.parse(文本) as unknown
}

function 格式化校验错误(错误列表: z.ZodIssue[]): string {
  return 错误列表
    .slice(0, 5)
    .map((项) => `${项.path.length > 0 ? 项.path.join('.') : 'root'}: ${项.message}`)
    .join('；')
}

/**
 * 调用支持函数调用约束（工具定义 JSON Schema）的流式请求，并在校验失败时自动携带具体错误信息打回重修。
 */
export async function 受控结构化AI调用<T>(选项: {
  openai客户端: OpenAI
  模型名称: string
  是否支持函数调用: boolean
  系统提示: string
  用户提示: string
  参数JSONSchema: Record<string, unknown>
  校验函数: (原始对象: unknown) => { success: true; data: T } | { success: false; error: string }
  宽松提取Schema: z.ZodType
  最多轮次?: number
}): Promise<T> {
  let 最多轮次 = 选项.最多轮次 ?? 3
  let 工具定义: OpenAI.Chat.Completions.ChatCompletionTool = {
    type: 'function',
    function: {
      name: 工具名,
      description: '提交严格符合参数 Schema 约束的结构化 JSON 结果。',
      parameters: 选项.参数JSONSchema,
    },
  }

  let 消息列表: 消息[] = [
    { role: 'system', content: 选项.系统提示 },
    { role: 'user', content: 选项.用户提示 },
  ]
  let 最后错误 = 'AI 未返回符合格式的结构化结果'

  for (let 轮次 = 1; 轮次 <= 最多轮次; 轮次 += 1) {
    let 请求结果 = await 流式请求({
      openai客户端: 选项.openai客户端,
      模型名称: 选项.模型名称,
      消息列表,
      工具列表: [工具定义],
      是否支持函数调用: 选项.是否支持函数调用,
    })

    let 候选对象: unknown = null
    let 命中工具 = 请求结果.工具调用列表.find((项) => 项.名称 === 工具名)
    if (命中工具 !== undefined) {
      try {
        候选对象 = 解析工具参数文本(命中工具.参数片段)
      } catch (错误) {
        最后错误 = `工具参数 JSON 解析失败：${错误 instanceof Error ? 错误.message : String(错误)}`
      }
    }

    if (候选对象 === null && 选项.是否支持函数调用 === false) {
      let 文本工具 = 从文本提取工具调用(请求结果.完整文本, new Set([工具名]))
      let 首个 = 文本工具?.[0]
      if (首个 !== undefined) {
        try {
          候选对象 = 解析工具参数文本(首个.参数片段)
        } catch (错误) {
          最后错误 = `工具调用参数解析失败：${错误 instanceof Error ? 错误.message : String(错误)}`
        }
      }
    }

    if (候选对象 === null) {
      let 文本提取 = 从文本提取结果(请求结果.完整文本, 选项.宽松提取Schema)
      if (文本提取 !== null) {
        候选对象 = 文本提取
      } else if (命中工具 === undefined) {
        console.warn(`[say-as] 第 ${轮次}/${最多轮次} 轮未能提取结构化结果:`, 请求结果.完整文本)
        最后错误 = `未找到符合格式的结构化 JSON 或 ${工具名} 工具调用`
      }
    }

    if (候选对象 !== null) {
      let 校验 = 选项.校验函数(候选对象)
      if (校验.success) return 校验.data
      console.warn(`[say-as] 第 ${轮次}/${最多轮次} 轮结构化校验失败:`, { 错误: 校验.error, 候选对象 })
      最后错误 = 校验.error
    }

    if (轮次 < 最多轮次) {
      消息列表.push({
        role: 'assistant',
        content: 请求结果.原始完整文本 !== '' ? 请求结果.原始完整文本 : JSON.stringify(候选对象 ?? {}),
      })
      消息列表.push({
        role: 'user',
        content: `上一轮输出未通过校验：${最后错误}\n请严格对照参数 Schema 中的枚举值与类型定义修正错误字段，并通过 ${工具名}（或纯 JSON）重新提交完整结果。`,
      })
    }
  }

  throw new Error(最后错误)
}

export { 格式化校验错误 }
