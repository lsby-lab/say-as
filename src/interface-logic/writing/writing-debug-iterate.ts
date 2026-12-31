import { 从文本提取结果, 校验并复制额外请求参数, 流式请求, type 消息 } from '@lsby/ai-call'
import OpenAI from 'openai'
import { z } from 'zod'
import { 获得调试AI配置 } from '../../global/env/env'
import { 全部理论 } from '../../model/writing/index'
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
    targetIndex: z.number().int().nonnegative().nullable(),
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

function 展开理论资料(理论文本: string): string {
  let 原文 = 理论文本.trim()
  if (原文 === '') return '无特定理论限制'
  let 命中 = 全部理论.filter((项) => 原文.includes(项.名称))
  if (命中.length === 0) return 原文
  let 资料块 = 命中.map((项) => `- 【${项.名称}】(${项.出处})：${项.解释}`).join('\n')
  return `${原文}\n\n已参考理论详细说明：\n${资料块}`
}

function 构建迭代提示词(参数: 迭代数组参数, 待处理项: readonly 演化数组项[]): string {
  let 理论段 = 展开理论资料(参数.theoryHint)
  let 补充段 = 参数.instruction.trim() === '' ? '无' : 参数.instruction.trim()
  let 上下文JSON = JSON.stringify(参数.items, null, 2)
  let 目标JSON = JSON.stringify(待处理项, null, 2)

  let 公共头 = [
    `原始写作要求：${参数.request}`,
    `当前完整结构（仅供参考上下文）：\n${上下文JSON}`,
    ...(参数.targetIndex === null ? [] : [`本次只修改第 ${String(参数.targetIndex + 1)} 块内容：\n${目标JSON}`]),
    `注入理论/风格参数：${理论段}`,
    `额外指令：${补充段}`,
  ].join('\n\n')

  switch (参数.mode) {
    case '瘦身分段':
      return [
        公共头,
        '',
        '任务：依据上述注入的理论/风格参数与额外指令，对命题数组进行「结构瘦身与分段」。',
        '1. 按理论/参数的要求决定保留、删减或合并哪些命题，并调整先后顺序；',
        '2. 将结果组织为可多层嵌套的数组结构（数组元素可以是字符串，也可以继续嵌套子数组以表达段落、句群或任意层级关系，层数不限）。',
        '',
        `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(迭代数组结果Schema)}`,
      ].join('\n')
    case '风格转译':
      return [
        公共头,
        '',
        '任务：依据上述注入的理论/风格参数与额外指令，改写待处理数组中的表达方式，保持数组结构合理且核心意图不丢失。',
        '',
        `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(迭代数组结果Schema)}`,
      ].join('\n')
    case '抽签变体':
      return [
        公共头,
        '',
        '任务：依据上述注入的理论/风格参数与额外指令，针对待处理内容一次性给出 4 个彼此明显不同的改写版本，供程序随机抽签选用。',
        '',
        `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(抽签变体结果Schema)}`,
      ].join('\n')
    case '拍平正文':
      return [
        公共头,
        '',
        '任务：把当前多层嵌套数组递归拍平去掉全部外壳，整理成自然段正文。',
        '1. 最外层的子数组通常对应自然段，内部任意深度的子数组自然衔接成完整语句；',
        '2. 忠于数组现有内容与上述理论/风格参数，不要擅自扩写无关信息，也不要加前后客套话。直接输出正文。',
      ].join('\n')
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
  let 待处理项: readonly 演化数组项[] =
    参数.targetIndex === null
      ? 参数.items
      : ((索引: number): readonly 演化数组项[] => {
          let 单项 = 参数.items[索引]
          if (单项 === undefined) throw new Error(`目标索引 ${String(索引)} 超出当前数组长度`)
          return [单项]
        })(参数.targetIndex)

  let 提问内容 = 构建迭代提示词(参数, 待处理项)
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

  let 说明Parts = [
    参数.targetIndex === null ? '全篇' : `第${String(参数.targetIndex + 1)}块`,
    ...(参数.theoryHint.trim() === '' ? [] : [参数.theoryHint.trim()]),
  ]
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
      let 局部结果: 演化数组项[]
      if (参数.mode === '抽签变体') {
        let 候选 = 抽签变体结果Schema.parse(提取).候选列表
        let 选中 = 候选[随机抽签(候选.length)]
        if (选中 === undefined) throw new Error('抽签结果为空')
        局部结果 = 选中
      } else {
        局部结果 = 迭代数组结果Schema.parse(提取).结果数组
      }

      if (参数.targetIndex === null) {
        return { items: 局部结果, text: null, prompt: 提问内容, rawReply: 最后回复, 说明 }
      }
      let 新数组 = [...参数.items]
      新数组.splice(参数.targetIndex, 1, ...局部结果)
      return { items: 新数组, text: null, prompt: 提问内容, rawReply: 最后回复, 说明 }
    }

    消息列表.push(
      { role: 'assistant', content: 最后回复 },
      { role: 'user', content: '输出不符合 JSON Schema 格式要求，请严格按照要求重新输出单个合法 JSON 对象。' },
    )
  }

  throw new Error(`连续 ${String(最多尝试)} 次迭代输出未通过校验：${最后回复.slice(0, 200)}`)
}
