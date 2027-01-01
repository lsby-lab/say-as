import { 从文本提取结果, 校验并复制额外请求参数, 流式请求, type 消息 } from '@lsby/ai-call'
import OpenAI from 'openai'
import { z } from 'zod'
import { 获得调试AI配置 } from '../../global/env/env'
import { type 作答请求 } from '../../model/writing/index'
import { 展开理论资料, 获取动作提示词 } from '../../model/writing/runtime/iterate-prompts'
import { 随机抽签 } from './draw-lots'

export type 演化数组项 = string | 演化数组项[]
export let 演化数组项Schema: z.ZodType<演化数组项> = z.lazy(() =>
  z.union([z.string().min(1), z.array(演化数组项Schema).min(1)]),
)

export let 迭代数组模式Schema = z.enum(['瘦身分段', '风格转译', '抽签变体', '拍平正文'])
export type 迭代数组模式 = z.infer<typeof 迭代数组模式Schema>

let 迭代模型参数Schema = z
  .object({
    temperature: z.number().min(0).max(2).optional(),
    topP: z.number().min(0).max(1).optional(),
    maxTokens: z.number().int().positive().optional(),
    reasoningEffort: z.enum(['low', 'medium', 'high']).optional(),
  })
  .strict()

export let 迭代数组参数Schema = z
  .object({
    taskId: z.string().min(1).nullable(),
    parentSnapshotId: z.string().min(1).nullable(),
    aiId: z.string().min(1),
    modelParams: 迭代模型参数Schema.optional(),
    request: z.string().trim().min(1),
    items: z.array(演化数组项Schema).min(1),
    mode: 迭代数组模式Schema,
    theoryHint: z.string(),
    instruction: z.string(),
  })
  .strict()
export type 迭代数组参数 = z.infer<typeof 迭代数组参数Schema>

let 迭代数组结果Schema = z
  .object({ 结果数组: z.array(演化数组项Schema).min(1).describe('演化后的数组，可以是字符串或字符串子数组') })
  .strict()

let 抽签变体结果Schema = z
  .object({
    候选列表: z
      .array(z.array(演化数组项Schema).min(1))
      .min(3)
      .max(6)
      .describe('3到6个风格和切入完全不同的候选改写数组'),
  })
  .strict()

function 转换Schema文本(模式: z.ZodTypeAny): string {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return JSON.stringify(副本)
}

function 构建迭代提示词(参数: 迭代数组参数): string {
  let 理论段 = 展开理论资料(参数.theoryHint)
  let 补充段 = 参数.instruction.trim() === '' ? '无' : 参数.instruction.trim()
  let 上下文JSON = JSON.stringify(参数.items, null, 2)

  let 公共头 = [
    `原始写作要求：${参数.request}`,
    `当前完整结构：\n${上下文JSON}`,
    `注入理论/风格参数：${理论段}`,
    `额外指令：${补充段}`,
  ].join('\n\n')

  let 动作任务 = 获取动作提示词(参数.mode)
  switch (参数.mode) {
    case '瘦身分段':
    case '风格转译':
      return [
        公共头,
        '',
        动作任务,
        '',
        `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(迭代数组结果Schema)}`,
      ].join('\n')
    case '抽签变体':
      return [
        公共头,
        '',
        动作任务,
        '',
        `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(抽签变体结果Schema)}`,
      ].join('\n')
    case '拍平正文':
      return [公共头, '', 动作任务].join('\n')
  }
}

export function 创建AI作答方(
  信号: AbortSignal,
  配置: { baseUrl: string; apiKey: string; model: string },
  模型参数?: z.infer<typeof 迭代模型参数Schema>,
): (请求: 作答请求) => Promise<string> {
  let 客户端 = new OpenAI({ apiKey: 配置.apiKey, baseURL: 配置.baseUrl.replace(/\/+$/u, '') })
  let 会话消息: 消息[] = [
    {
      role: 'system',
      content:
        '请严格按照用户每一步的要求作答；如果要求按照 JSON Schema 输出，只输出单个合法 JSON 对象，不要附加代码块或额外解释。',
    },
  ]

  return async (请求: 作答请求): Promise<string> => {
    if (信号.aborted === true) throw new Error('调试任务已停止')
    会话消息.push({ role: 'user', content: 请求.内容 })

    let 额外参数 =
      模型参数?.reasoningEffort === undefined
        ? undefined
        : 校验并复制额外请求参数({ reasoning_effort: 模型参数.reasoningEffort })

    let 结果 = await 流式请求({
      openai客户端: 客户端,
      模型名称: 配置.model,
      消息列表: 会话消息,
      中断信号: 信号,
      是否使用引导前缀: false,
      温度: 模型参数?.temperature,
      核采样: 模型参数?.topP,
      最大输出token: 模型参数?.maxTokens,
      额外请求参数: 额外参数,
    })

    if (结果.已中断 === true) throw new Error('调试任务已停止')
    let 回复 = 结果.完整文本
    if (回复.trim() === '') throw new Error('模型返回了空内容')
    会话消息.push({ role: 'assistant', content: 回复 })
    return 回复
  }
}

export type 迭代生成结果 = Readonly<{
  items: 演化数组项[]
  text: string | null
  prompt: string
  rawReply: string
  说明: string
}>

export async function 执行数组迭代模型调用(参数: 迭代数组参数): Promise<迭代生成结果> {
  let 配置 = 获得调试AI配置(参数.aiId)
  let 客户端 = new OpenAI({ apiKey: 配置.apiKey, baseURL: 配置.baseUrl.replace(/\/+$/u, '') })
  let 提问内容 = 构建迭代提示词(参数)
  let 消息列表: 消息[] = [
    {
      role: 'system',
      content:
        参数.mode === '拍平正文'
          ? '请严格按照用户要求直接输出最终正文，不要附带任何解释或代码块。'
          : '请严格按照用户要求输出单个合法 JSON 对象，不要附带任何额外解释。',
    },
    { role: 'user', content: 提问内容 },
  ]

  let 额外参数 =
    参数.modelParams?.reasoningEffort === undefined
      ? undefined
      : 校验并复制额外请求参数({ reasoning_effort: 参数.modelParams.reasoningEffort })

  let 说明Parts = [参数.mode, ...(参数.theoryHint.trim() === '' ? [] : [参数.theoryHint.trim()])]
  let 新快照id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  let 说明 = `${新快照id}::${参数.parentSnapshotId ?? ''}@@${说明Parts.join(' · ')}`

  let 最多尝试 = 3
  let 最后回复 = ''
  for (let 轮次 = 1; 轮次 <= 最多尝试; 轮次++) {
    let 结果 = await 流式请求({
      openai客户端: 客户端,
      模型名称: 配置.model,
      消息列表,
      是否使用引导前缀: false,
      温度: 参数.modelParams?.temperature,
      核采样: 参数.modelParams?.topP,
      最大输出token: 参数.modelParams?.maxTokens,
      额外请求参数: 额外参数,
    })
    最后回复 = 结果.完整文本
    if (最后回复.trim() === '') {
      消息列表.push({ role: 'assistant', content: 最后回复 }, { role: 'user', content: '回答为空，请重新完整输出。' })
      continue
    }

    if (参数.mode === '拍平正文') {
      return { items: [...参数.items], text: 最后回复.trim(), prompt: 提问内容, rawReply: 最后回复, 说明 }
    }

    let 目标Schema = 参数.mode === '抽签变体' ? 抽签变体结果Schema : 迭代数组结果Schema
    let 提取 = 从文本提取结果(最后回复, 目标Schema)
    if (提取 !== null) {
      let 结果数组 =
        参数.mode === '抽签变体'
          ? ((): 演化数组项[] => {
              let 候选 = 抽签变体结果Schema.parse(提取).候选列表
              let 选中 = 候选[随机抽签(候选.length)]
              if (选中 === undefined) throw new Error('抽签结果为空')
              return 选中
            })()
          : 迭代数组结果Schema.parse(提取).结果数组
      return { items: 结果数组, text: null, prompt: 提问内容, rawReply: 最后回复, 说明 }
    }

    消息列表.push(
      { role: 'assistant', content: 最后回复 },
      { role: 'user', content: '输出不符合 JSON Schema 格式要求，请严格按照要求重新输出单个合法 JSON 对象。' },
    )
  }

  throw new Error(`连续 ${String(最多尝试)} 次迭代输出未通过校验：${最后回复.slice(0, 200)}`)
}
