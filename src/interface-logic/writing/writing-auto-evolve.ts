import { 从文本提取结果, 校验并复制额外请求参数, 流式请求, type 消息 } from '@lsby/ai-call'
import OpenAI from 'openai'
import { z } from 'zod'
import { 获得调试AI配置 } from '../../global/env/env'
import {
  全部理论,
  展开评价标签说明,
  type 自动演化步记录,
  type 自动演化结果,
  type 自动演化请求,
} from '../../model/writing/index'
import { 展开动作说明, 演化动作列表, type 演化动作 } from '../../model/writing/runtime/iterate-prompts'
import { 演化数组项Schema, type 演化数组项 } from './writing-debug-iterate'

let 评审输出Schema = z
  .object({
    score: z.number().int().min(0).max(100).describe('综合评分，0到100之间的整数'),
    highlights: z.array(z.string().trim().min(1)).describe('具体亮点列表，没有则为空数组'),
    issues: z.array(z.string().trim().min(1)).describe('具体扣分点或触发的反向标签，没有则为空数组'),
  })
  .strict()

export type 结构化评审 = z.infer<typeof 评审输出Schema>

function 格式化评审意见(评审: 结构化评审): string {
  let 段落: string[] = []
  if (评审.highlights.length > 0) 段落.push(`亮点：\n${评审.highlights.map((s) => `- ${s}`).join('\n')}`)
  if (评审.issues.length > 0) 段落.push(`扣分点：\n${评审.issues.map((s) => `- ${s}`).join('\n')}`)
  let 文本 = 段落.join('\n\n')
  return 文本 === '' ? '暂无具体意见' : 文本
}

let 操作输出Schema = z
  .object({
    mode: z.enum(演化动作列表).describe('本次选择的演化动作'),
    theoryHint: z.string().trim().min(1).describe('从理论库挑选1到3个理论名称，多个用 / 分隔'),
    instruction: z.string().describe('本次针对性操作说明（可为空字符串）'),
    结果数组: z.array(演化数组项Schema).min(1).describe('演化后的完整文章数组'),
  })
  .strict()

function 转换Schema文本(模式: z.ZodTypeAny): string {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return JSON.stringify(副本)
}

function 拍平数组为段落列表(数组: readonly 演化数组项[]): string[] {
  let 拍平项 = (项: 演化数组项): string => (typeof 项 === 'string' ? 项 : 项.map((子) => 拍平项(子)).join(''))
  return 数组.map((项) => 拍平项(项))
}

async function 发送会话轮次<T extends z.ZodTypeAny>(params: {
  aiId: string
  messages: 消息[]
  userPrompt: string
  schema: T
  temperature: number
  topP?: number | undefined
  maxTokens?: number | undefined
  reasoningEffort?: 'low' | 'medium' | 'high' | undefined
}): Promise<{ data: z.infer<T>; rawReply: string }> {
  let 配置 = 获得调试AI配置(params.aiId)
  let 客户端 = new OpenAI({ apiKey: 配置.apiKey, baseURL: 配置.baseUrl.replace(/\/+$/u, '') })
  params.messages.push({ role: 'user', content: params.userPrompt })

  let 额外参数 =
    params.reasoningEffort === undefined
      ? undefined
      : 校验并复制额外请求参数({ reasoning_effort: params.reasoningEffort })

  let 最后回复 = ''
  for (let 轮次 = 1; 轮次 <= 3; 轮次++) {
    let 结果 = await 流式请求({
      openai客户端: 客户端,
      模型名称: 配置.model,
      消息列表: params.messages,
      是否使用引导前缀: false,
      温度: params.temperature,
      核采样: params.topP,
      最大输出token: params.maxTokens,
      额外请求参数: 额外参数,
    })
    最后回复 = 结果.完整文本
    if (最后回复.trim() === '') {
      params.messages.push(
        { role: 'assistant', content: 最后回复 },
        { role: 'user', content: '回答为空，请重新完整输出。' },
      )
      continue
    }
    let 提取 = 从文本提取结果(最后回复, params.schema)
    if (提取 !== null) {
      let data = params.schema.parse(提取)
      params.messages.push({ role: 'assistant', content: 最后回复 })
      return { data, rawReply: 最后回复 }
    }
    params.messages.push(
      { role: 'assistant', content: 最后回复 },
      { role: 'user', content: '输出不符合 JSON Schema 格式要求，请严格输出单个合法 JSON 对象。' },
    )
  }
  throw new Error(`会话模型连续 3 次输出未通过校验：${最后回复.slice(0, 200)}`)
}

export type 评审记录载荷 = Readonly<{
  snapshotId: string
  step: number
  action: '初始评估' | '前进' | '回退' | '达标结束'
  score: number
  feedback: string
  prompt: string
  rawReply: string
}>

export type 操作产出载荷 = Readonly<{
  parentSnapshotId: string | null
  mode: 演化动作
  theoryHint: string
  prompt: string
  rawReply: string
  items: 演化数组项[]
}>

export async function 执行自动演化循环(
  参数: 自动演化请求,
  回调: Readonly<{
    保存操作快照: (产出: 操作产出载荷) => Promise<string | null>
    保存评审记录: (记录: 评审记录载荷) => Promise<void>
    保存系统提示词?: (载荷: { operatorSystemPrompt: string; judgeSystemPrompt: string }) => Promise<void>
    保存结构化评审?: (step: number, 评审: 结构化评审) => void
    写实时日志: (文本: string) => void
  }>,
): Promise<自动演化结果> {
  let 理论清单 = 全部理论.map((t) => `- ${t.名称}（${t.出处}）：${t.解释}`).join('\n')

  let 评审系统提示词 = [
    '你是严格的写作评审专家。根据用户需求与正/反向评分标准，对每一轮提交的文章进行客观打分，指出具体亮点与扣分点（只评价不代写修改方案）。',
    `用户需求：${参数.request}`,
    `通过分数线：${String(参数.targetScore)} / 100`,
    `【正向评分标准（满足越多越高分）】：\n${展开评价标签说明(参数.positiveTags)}`,
    `【反向扣分标准（出现则大幅扣分并在扣分点中点名）】：\n${展开评价标签说明(参数.negativeTags)}`,
    `请严格按照以下 JSON Schema 输出单个合法 JSON 对象（不要附加解释）：\n${转换Schema文本(评审输出Schema)}`,
  ].join('\n\n')

  let 评审会话: 消息[] = [{ role: 'system', content: 评审系统提示词 }]

  let 操作系统提示词 = [
    '你是写作演化操作者。根据用户需求、评审指出的亮点与扣分点以及理论库，自己挑选最对症的理论执行演化，并输出演化后的完整数组 JSON。',
    `用户需求：${参数.request}`,
    `【可选理论库】：\n${理论清单}`,
    [
      '执行规则：',
      '1. 针对每轮评审修改意见，从理论库挑选 1~3 个最对症的理论，并从下列动作中选择一个：',
      展开动作说明(演化动作列表),
      '2. 按所选动作处理当前数据，输出完整的 `结果数组`。',
    ].join('\n'),
    `请严格按照以下 JSON Schema 输出单个合法 JSON 对象（不要附加解释）：\n${转换Schema文本(操作输出Schema)}`,
  ].join('\n\n')

  let 操作会话: 消息[] = [
    { role: 'system', content: 操作系统提示词 },
    { role: 'user', content: `用户需求：${参数.request}\n请给出当前待演化的初始命题数组。` },
    { role: 'assistant', content: JSON.stringify({ 结果数组: 参数.items }) },
  ]

  await 回调.保存系统提示词?.({ operatorSystemPrompt: 操作系统提示词, judgeSystemPrompt: 评审系统提示词 })

  let 构建评审提问 = (当前数据: readonly 演化数组项[], 轮次说明: string): string => {
    let 段落列表 = 拍平数组为段落列表(当前数据)
    let 编号正文 = 段落列表.map((段, i) => `[第${String(i + 1)}段] ${段}`).join('\n\n')
    return `${轮次说明}（共 ${String(段落列表.length)} 段）：\n${编号正文}`
  }

  let 构建操作提问 = (
    当前数据: readonly 演化数组项[],
    上轮分数: number,
    修改意见: string,
    附带当前数据: boolean,
  ): string =>
    [
      `当前评审得分：${String(上轮分数)} / ${String(参数.targetScore)}（未通过）`,
      `评审修改意见：\n${修改意见}`,
      ...(附带当前数据
        ? [`当前数据（完整 JSON 数组）：\n${JSON.stringify(当前数据, null, 2)}`]
        : ['请直接基于你上一轮输出的最新数组继续按理论库演化。']),
    ].join('\n\n')

  // 第 0 步：用评审会话评估当前初始数据
  回调.写实时日志('评审会话正在评估当前数据...')
  let 初始数组 = 参数.items as 演化数组项[]
  let 初始提问 = 构建评审提问(初始数组, '初始文章')
  let 初始评审 = await 发送会话轮次({
    aiId: 参数.aiId,
    messages: 评审会话,
    userPrompt: 初始提问,
    schema: 评审输出Schema,
    temperature: 0.1,
    topP: 参数.modelParams?.topP,
    reasoningEffort: 参数.modelParams?.reasoningEffort,
  })
  let 初始通过 = 初始评审.data.score >= 参数.targetScore
  let 初始意见 = 格式化评审意见(初始评审.data)
  回调.保存结构化评审?.(0, 初始评审.data)
  回调.写实时日志(
    `初始评估：${String(初始评审.data.score)} 分（${初始通过 ? '已通过' : '未通过'}）\n修改意见：${初始意见}`,
  )
  if (参数.parentSnapshotId !== null) {
    await 回调.保存评审记录({
      snapshotId: 参数.parentSnapshotId,
      step: 0,
      action: '初始评估',
      score: 初始评审.data.score,
      feedback: 初始意见,
      prompt: 初始提问,
      rawReply: 初始评审.rawReply,
    })
  }

  let 当前节点id = 参数.parentSnapshotId
  let 当前数组 = 初始数组
  let 当前分数 = 初始评审.data.score
  let 当前意见 = 初始意见

  let 最优节点id = 参数.parentSnapshotId
  let 最优数组 = 初始数组
  let 最优分数 = 初始评审.data.score

  let 步记录列表: 自动演化步记录[] = []
  if (初始通过 === true) {
    return {
      initialScore: 初始评审.data.score,
      initialFeedback: 初始意见,
      bestSnapshotId: 最优节点id,
      bestScore: 最优分数,
      bestItems: 最优数组,
      steps: 步记录列表,
    }
  }

  let 需附带当前数据 = false
  for (let step = 1; step <= 参数.maxSteps; step++) {
    回调.写实时日志(`第 ${String(step)}/${String(参数.maxSteps)} 步：操作会话正在挑选理论并演化...`)
    let 操作提问 = 构建操作提问(当前数组, 当前分数, 当前意见, 需附带当前数据)
    let 操作响应 = await 发送会话轮次({
      aiId: 参数.aiId,
      messages: 操作会话,
      userPrompt: 操作提问,
      schema: 操作输出Schema,
      temperature: 参数.modelParams?.temperature ?? 0.7,
      topP: 参数.modelParams?.topP,
      maxTokens: 参数.modelParams?.maxTokens,
      reasoningEffort: 参数.modelParams?.reasoningEffort,
    })

    let 新数组 = 操作响应.data.结果数组
    let 新快照id = await 回调.保存操作快照({
      parentSnapshotId: 当前节点id,
      mode: 操作响应.data.mode,
      theoryHint: 操作响应.data.theoryHint,
      prompt: 操作提问,
      rawReply: 操作响应.rawReply,
      items: 新数组,
    })
    回调.写实时日志(
      `第 ${String(step)} 步操作完成：[${操作响应.data.mode} · ${操作响应.data.theoryHint}]，正在交由评审会话打分...`,
    )

    let 评审提问 = 构建评审提问(新数组, `第 ${String(step)} 步演化后文章`)
    let 评审响应 = await 发送会话轮次({
      aiId: 参数.aiId,
      messages: 评审会话,
      userPrompt: 评审提问,
      schema: 评审输出Schema,
      temperature: 0.1,
      topP: 参数.modelParams?.topP,
      reasoningEffort: 参数.modelParams?.reasoningEffort,
    })

    let 分数 = 评审响应.data.score
    let 通过 = 分数 >= 参数.targetScore
    let 意见 = 格式化评审意见(评审响应.data)
    回调.保存结构化评审?.(step, 评审响应.data)

    if (分数 > 最优分数) {
      最优分数 = 分数
      最优节点id = 新快照id
      最优数组 = 新数组
    }

    let 动作: '前进' | '回退' | '达标结束' = 通过 ? '达标结束' : 分数 > 当前分数 ? '前进' : '回退'
    if (新快照id !== null) {
      await 回调.保存评审记录({
        snapshotId: 新快照id,
        step,
        action: 动作,
        score: 分数,
        feedback: 意见,
        prompt: 评审提问,
        rawReply: 评审响应.rawReply,
      })
    }

    步记录列表.push({
      step,
      parentSnapshotId: 当前节点id,
      snapshotId: 新快照id,
      mode: 操作响应.data.mode,
      theoryHint: 操作响应.data.theoryHint,
      instruction: 操作响应.data.instruction,
      score: 分数,
      feedback: 意见,
      action: 动作,
    })

    if (通过 === true) {
      回调.写实时日志(`第 ${String(step)} 步 [达标结束] ${String(分数)} 分：${意见}`)
      break
    }

    if (分数 > 当前分数) {
      回调.写实时日志(`第 ${String(step)} 步 [前进] ${String(当前分数)} -> ${String(分数)} 分：${意见}`)
      当前节点id = 新快照id
      当前数组 = 新数组
      当前分数 = 分数
      当前意见 = 意见
      需附带当前数据 = false
    } else {
      回调.写实时日志(
        `第 ${String(step)} 步 [回退] 得分 ${String(分数)} <= 当前 ${String(当前分数)} 分，将意见带回父版本重试：${意见}`,
      )
      当前意见 = `（上一次尝试「${操作响应.data.mode} · ${操作响应.data.theoryHint}」仅得 ${String(分数)} 分已回退，请避开相同问题并换策略）\n${意见}`
      需附带当前数据 = true
    }
  }

  return {
    initialScore: 初始评审.data.score,
    initialFeedback: 初始意见,
    bestSnapshotId: 最优节点id,
    bestScore: 最优分数,
    bestItems: 最优数组,
    steps: 步记录列表,
  }
}
