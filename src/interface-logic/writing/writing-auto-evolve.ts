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
import { type 演化数组项 } from './writing-debug-iterate'

let 裁判结果Schema = z
  .object({
    score: z.number().int().min(0).max(100).describe('综合评分，0到100之间的整数'),
    reason: z.string().trim().min(1).describe('逐项说明加分点与扣分点（命中哪些正向/反向标签）'),
  })
  .strict()

let 决策结果Schema = z
  .object({
    mode: z.enum(['瘦身分段', '风格转译']).describe('演化动作'),
    theoryHint: z.string().trim().min(1).describe('从理论库挑选1到3个理论名称，多个用 / 分隔'),
    targetIndex: z.number().int().nonnegative().nullable().describe('全篇填 null，仅改第 N 块填从 0 开始的下标'),
    instruction: z.string().describe('极简修正指令（可为空字符串；严禁写诱导说书腔或设问的形容词）'),
    reason: z.string().trim().min(1).describe('为什么选择这一步方案'),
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

async function 请求结构化JSON<T extends z.ZodTypeAny>(params: {
  aiId: string
  systemPrompt: string
  userPrompt: string
  schema: T
  temperature: number
  reasoningEffort?: 'low' | 'medium' | 'high' | undefined
}): Promise<z.infer<T>> {
  let 配置 = 获得调试AI配置(params.aiId)
  let 客户端 = new OpenAI({ apiKey: 配置.apiKey, baseURL: 配置.baseUrl.replace(/\/+$/u, '') })
  let 消息列表: 消息[] = [
    { role: 'system', content: params.systemPrompt },
    { role: 'user', content: params.userPrompt },
  ]
  let 额外参数 =
    params.reasoningEffort === undefined
      ? undefined
      : 校验并复制额外请求参数({ reasoning_effort: params.reasoningEffort })

  let 最后回复 = ''
  for (let 轮次 = 1; 轮次 <= 3; 轮次++) {
    let 结果 = await 流式请求({
      openai客户端: 客户端,
      模型名称: 配置.model,
      消息列表,
      是否使用引导前缀: false,
      温度: params.temperature,
      额外请求参数: 额外参数,
    })
    最后回复 = 结果.完整文本
    if (最后回复.trim() === '') {
      消息列表.push({ role: 'assistant', content: 最后回复 }, { role: 'user', content: '回答为空，请重新完整输出。' })
      continue
    }
    let 提取 = 从文本提取结果(最后回复, params.schema)
    if (提取 !== null) {
      return params.schema.parse(提取)
    }
    消息列表.push(
      { role: 'assistant', content: 最后回复 },
      { role: 'user', content: '输出不符合 JSON Schema 格式要求，请严格输出单个合法 JSON 对象。' },
    )
  }
  throw new Error(`自动演化辅助模型输出校验失败：${最后回复.slice(0, 200)}`)
}

async function 裁判打分(params: {
  aiId: string
  request: string
  items: readonly 演化数组项[]
  positiveTags: readonly string[]
  negativeTags: readonly string[]
  reasoningEffort?: 'low' | 'medium' | 'high' | undefined
}): Promise<{ score: number; reason: string }> {
  let 段落列表 = 拍平数组为段落列表(params.items)
  let 编号正文 = 段落列表.map((段, i) => `[第${String(i + 1)}段] ${段}`).join('\n\n')
  let 提示词 = [
    `原始写作要求：${params.request}`,
    `当前文章（共 ${String(段落列表.length)} 段）：\n${编号正文}`,
    `【正向加分标签】（满足越多、越自然，分数越高）：\n${展开评价标签说明(params.positiveTags)}`,
    `【反向扣分标签】（一旦出现明显特征，必须大幅扣分并在理由中点名指出）：\n${展开评价标签说明(params.negativeTags)}`,
    '请严格对照上述正向与反向标签客观打分（0-100 整数）。不要迎合花哨修辞，直接指出问题所在。',
    `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(裁判结果Schema)}`,
  ].join('\n\n')

  return await 请求结构化JSON({
    aiId: params.aiId,
    systemPrompt: '你是一位严格按正/反向语言学标签打分的审稿裁判，只输出单个合法 JSON 对象。',
    userPrompt: 提示词,
    schema: 裁判结果Schema,
    temperature: 0.1,
    reasoningEffort: params.reasoningEffort,
  })
}

async function 决策下一步(params: {
  aiId: string
  request: string
  items: readonly 演化数组项[]
  currentScore: number
  currentReason: string
  positiveTags: readonly string[]
  negativeTags: readonly string[]
  deadEnds: readonly { mode: string; theoryHint: string; targetIndex: number | null; score: number; reason: string }[]
  reasoningEffort?: 'low' | 'medium' | 'high' | undefined
}): Promise<z.infer<typeof 决策结果Schema>> {
  let 段落列表 = 拍平数组为段落列表(params.items)
  let 编号正文 = 段落列表.map((段, i) => `[下标 ${String(i)} / 第${String(i + 1)}段] ${段}`).join('\n\n')
  let 理论清单 = 全部理论.map((t) => `- ${t.名称}：${t.解释}`).join('\n')
  let 死胡同文本 =
    params.deadEnds.length === 0
      ? '无'
      : params.deadEnds
          .map(
            (d, i) =>
              `${String(i + 1)}. 动作=${d.mode} | 理论=${d.theoryHint} | 范围=${d.targetIndex === null ? '全篇' : `下标${String(d.targetIndex)}`} -> 得分 ${String(d.score)}（失败原因：${d.reason}）`,
          )
          .join('\n')

  let 提示词 = [
    `原始写作要求：${params.request}`,
    `当前文章（共 ${String(段落列表.length)} 块）：\n${编号正文}`,
    `当前得分：${String(params.currentScore)} / 100\n当前裁判诊断：${params.currentReason}`,
    `【正向目标标签】：\n${展开评价标签说明(params.positiveTags)}`,
    `【反向避坑标签】：\n${展开评价标签说明(params.negativeTags)}`,
    `【当前节点已尝试过且被回退的死胡同（切勿重复相同组合）】：\n${死胡同文本}`,
    `【可选理论库】：\n${理论清单}`,
    [
      '决策指南：',
      '1. 如果段落过多过碎、结构混乱，优先选「瘦身分段」（如 信息结构理论 / 修辞结构理论 / 冰山理论）。',
      '2. 如果结构已紧凑，针对裁判指出的具体病症选「风格转译」+ 1~2个对症理论（如缺引入选 共同基础 / 叙事定景，缺衔接选 主位推进模式 / 语篇衔接理论，语域不适选 语域理论）。',
      '3. 如果只有某一段有问题（例如第0段缺引入），可把 targetIndex 设为对应下标（如 0），避免破坏已顺畅的段落；全篇调整则设 null。',
      '4. instruction 尽量留空或只写不超过25字的极简修正指令，严禁写“生动活泼”“口语化设问”等诱发反向标签的词。',
    ].join('\n'),
    `请严格按照以下 JSON Schema 输出单个合法 JSON 对象：\n${转换Schema文本(决策结果Schema)}`,
  ].join('\n\n')

  return await 请求结构化JSON({
    aiId: params.aiId,
    systemPrompt: '你是写作演化总控决策者，根据裁判诊断和理论库选择最有效的下一步演化方案，只输出单个合法 JSON 对象。',
    userPrompt: 提示词,
    schema: 决策结果Schema,
    temperature: 0.3,
    reasoningEffort: params.reasoningEffort,
  })
}

export async function 执行自动演化循环(
  参数: 自动演化请求,
  执行单步迭代: (stepParams: {
    taskId: string | null
    parentSnapshotId: string | null
    aiId: string
    modelParams?: 自动演化请求['modelParams']
    request: string
    items: 演化数组项[]
    targetIndex: number | null
    mode: '瘦身分段' | '风格转译'
    theoryHint: string
    instruction: string
  }) => Promise<{ snapshotId: string | null; items: 演化数组项[] }>,
  日志回调?: (文本: string) => void,
): Promise<自动演化结果> {
  let 记日志 = (文本: string): void => {
    日志回调?.(文本)
  }
  记日志('正在使用裁判 AI 评估初始文本...')
  let 初始数组 = 参数.items as 演化数组项[]
  let 初始评估 = await 裁判打分({
    aiId: 参数.aiId,
    request: 参数.request,
    items: 初始数组,
    positiveTags: 参数.positiveTags,
    negativeTags: 参数.negativeTags,
    reasoningEffort: 参数.modelParams?.reasoningEffort,
  })
  记日志(`初始得分：${String(初始评估.score)} 分（目标 ${String(参数.targetScore)} 分）\n诊断：${初始评估.reason}`)

  let 当前节点id = 参数.parentSnapshotId
  let 当前数组 = 初始数组
  let 当前分数 = 初始评估.score
  let 当前理由 = 初始评估.reason

  let 最优节点id = 参数.parentSnapshotId
  let 最优数组 = 初始数组
  let 最优分数 = 初始评估.score

  let 步记录列表: 自动演化步记录[] = []
  let 死胡同列表: { mode: string; theoryHint: string; targetIndex: number | null; score: number; reason: string }[] = []

  if (当前分数 >= 参数.targetScore) {
    return {
      initialScore: 初始评估.score,
      initialReason: 初始评估.reason,
      bestSnapshotId: 最优节点id,
      bestScore: 最优分数,
      bestItems: 最优数组,
      steps: 步记录列表,
    }
  }

  for (let step = 1; step <= 参数.maxSteps; step++) {
    记日志(`第 ${String(step)}/${String(参数.maxSteps)} 步：决策 AI 正在选择理论与动作...`)
    let 决策 = await 决策下一步({
      aiId: 参数.aiId,
      request: 参数.request,
      items: 当前数组,
      currentScore: 当前分数,
      currentReason: 当前理由,
      positiveTags: 参数.positiveTags,
      negativeTags: 参数.negativeTags,
      deadEnds: 死胡同列表,
      reasoningEffort: 参数.modelParams?.reasoningEffort,
    })

    let 合法下标 =
      决策.targetIndex !== null && 决策.targetIndex >= 0 && 决策.targetIndex < 当前数组.length ? 决策.targetIndex : null
    let 范围说明 = 合法下标 === null ? '全篇' : `第${String(合法下标 + 1)}块`
    记日志(`第 ${String(step)} 步决策：[${决策.mode} · ${决策.theoryHint} · ${范围说明}]，正在生成演化稿...`)

    let 产出 = await 执行单步迭代({
      taskId: 参数.taskId,
      parentSnapshotId: 当前节点id,
      aiId: 参数.aiId,
      modelParams: 参数.modelParams,
      request: 参数.request,
      items: 当前数组,
      targetIndex: 合法下标,
      mode: 决策.mode,
      theoryHint: 决策.theoryHint,
      instruction: 决策.instruction,
    })

    记日志(`第 ${String(step)} 步生成完成，正在裁判打分...`)
    let 新评估 = await 裁判打分({
      aiId: 参数.aiId,
      request: 参数.request,
      items: 产出.items,
      positiveTags: 参数.positiveTags,
      negativeTags: 参数.negativeTags,
      reasoningEffort: 参数.modelParams?.reasoningEffort,
    })

    if (新评估.score > 最优分数) {
      最优分数 = 新评估.score
      最优节点id = 产出.snapshotId
      最优数组 = 产出.items
    }

    if (新评估.score >= 参数.targetScore) {
      记日志(`第 ${String(step)} 步 [达标结束] ${String(新评估.score)} 分：${新评估.reason}`)
      步记录列表.push({
        step,
        parentSnapshotId: 当前节点id,
        snapshotId: 产出.snapshotId,
        mode: 决策.mode,
        theoryHint: 决策.theoryHint,
        targetIndex: 合法下标,
        instruction: 决策.instruction,
        decisionReason: 决策.reason,
        score: 新评估.score,
        evalReason: 新评估.reason,
        action: '达标结束',
      })
      break
    }

    if (新评估.score > 当前分数) {
      记日志(`第 ${String(step)} 步 [前进] ${String(当前分数)} -> ${String(新评估.score)} 分：${新评估.reason}`)
      步记录列表.push({
        step,
        parentSnapshotId: 当前节点id,
        snapshotId: 产出.snapshotId,
        mode: 决策.mode,
        theoryHint: 决策.theoryHint,
        targetIndex: 合法下标,
        instruction: 决策.instruction,
        decisionReason: 决策.reason,
        score: 新评估.score,
        evalReason: 新评估.reason,
        action: '前进',
      })
      当前节点id = 产出.snapshotId
      当前数组 = 产出.items
      当前分数 = 新评估.score
      当前理由 = 新评估.reason
      死胡同列表 = []
    } else {
      记日志(`第 ${String(step)} 步 [回退] 得分 ${String(新评估.score)}，当前 ${String(当前分数)}：${新评估.reason}`)
      步记录列表.push({
        step,
        parentSnapshotId: 当前节点id,
        snapshotId: 产出.snapshotId,
        mode: 决策.mode,
        theoryHint: 决策.theoryHint,
        targetIndex: 合法下标,
        instruction: 决策.instruction,
        decisionReason: 决策.reason,
        score: 新评估.score,
        evalReason: 新评估.reason,
        action: '回退',
      })
      死胡同列表.push({
        mode: 决策.mode,
        theoryHint: 决策.theoryHint,
        targetIndex: 合法下标,
        score: 新评估.score,
        reason: 新评估.reason,
      })
    }
  }

  return {
    initialScore: 初始评估.score,
    initialReason: 初始评估.reason,
    bestSnapshotId: 最优节点id,
    bestScore: 最优分数,
    bestItems: 最优数组,
    steps: 步记录列表,
  }
}
