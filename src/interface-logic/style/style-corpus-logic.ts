import { 从文本提取结果, 流式请求 } from '@lsby/ai-call'
import { 心理学文风透镜, type 心理学文风样本快照 } from '@lsby/lens-box-psychology-style-lens'
import { Kysely } from 'kysely'
import OpenAI from 'openai'
import { z } from 'zod'
import {
  例句来源类型Schema,
  切分文风素材,
  抽取示例池片段,
  构建文风提示词,
  示例池条目,
} from '../../model/style/style-corpus'
import type { DB } from '../../types/db'
import { 读取AI模型配置 } from './style-role-logic'

function 生成编号(): string {
  return globalThis.crypto.randomUUID()
}

function 现在时间(): string {
  return new Date().toISOString()
}

function 格式化心理学快照(快照: 心理学文风样本快照): string {
  return [
    `- 人物性格：主导特质[${快照.人物性格.主导特质.join('、')}]；情绪基调：${快照.人物性格.情绪基调}`,
    `- 表达与防御：表达动机「${快照.人物性格.表达动机}」；互动姿态：${快照.人物性格.防御或互动姿态}`,
    `- 对话场景：${快照.对话场景.场景类型}（社交距离：${快照.对话场景.社交距离}，权力位阶：${快照.对话场景.权力位阶}，气氛张力：${快照.对话场景.气氛张力}）`,
  ].join('\n')
}

let 生成例句结果Schema = z.object({ sentences: z.array(z.string().trim().min(1)) }).strict()

function 均匀抽样<T>(列表: readonly T[], 上限: number): T[] {
  if (列表.length <= 上限) return [...列表]
  let 结果: T[] = []
  let 步长 = 列表.length / 上限
  for (let 索引 = 0; 索引 < 上限; 索引 += 1) {
    let 目标 = 列表[Math.floor(索引 * 步长)]
    if (目标 !== undefined) 结果.push(目标)
  }
  return 结果
}

export async function 导入参考文章(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleId: string; rawText: string },
): Promise<{ 新增原句数: number; 总数: number }> {
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('id', '=', 输入.roleId)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) throw new Error('角色不存在')

  let 已有条目 = await 数据库.selectFrom('style_example').select('content').where('role_id', '=', 角色.id).execute()
  let 已有集合 = new Set(已有条目.map((项): string => 项.content))

  let 切分结果 = 切分文风素材(输入.rawText)
  let 新增原句列表 = 切分结果.filter((片段): boolean => 已有集合.has(片段) === false)

  for (let 片段 of 新增原句列表) {
    await 数据库
      .insertInto('style_example')
      .values({ id: 生成编号(), role_id: 角色.id, content: 片段, source_type: '原始语料', enabled: 1 })
      .execute()
    已有集合.add(片段)
  }

  await 数据库.updateTable('style_role').set({ updated_at: 现在时间() }).where('id', '=', 角色.id).execute()
  return { 新增原句数: 新增原句列表.length, 总数: 已有条目.length + 新增原句列表.length }
}

/**
 * 根据用户输入的自然语言描述（几个词或一段印象），调用 AI 生成结构清晰的角色说明。
 */
export async function AI生成角色说明(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { name: string; prompt: string; examples: string },
): Promise<{ description: string }> {
  let 模型配置 = await 读取AI模型配置(数据库, 用户id)
  if (模型配置 === null) {
    throw new Error('请先在「AI 模型配置」中完成模型配置。')
  }

  let 角色名称 = 输入.name.trim()
  let 描述文本 = 输入.prompt.trim()
  let 例句文本 = 输入.examples.trim()
  if (角色名称 === '' && 描述文本 === '' && 例句文本 === '') {
    throw new Error('请先填写角色名称、角色描述或参考例句')
  }

  let openai客户端 = new OpenAI({ apiKey: 模型配置.apiKey, baseURL: 模型配置.baseUrl, dangerouslyAllowBrowser: true })

  let 用户提示 = [
    ...(角色名称 !== '' ? [`角色名称：${角色名称}`] : []),
    ...(描述文本 !== '' ? [`用户提供的自由描述：${描述文本}`] : []),
    ...(例句文本 !== '' ? [`用户提供的参考例句：\n${例句文本}`] : []),
    '',
    描述文本 !== '' || 例句文本 !== ''
      ? '请综合上述角色信息、描述与参考例句中的语气、用词习惯和表达节奏，提炼并生成一段可直接用于文风模仿的角色说明。'
      : `用户未提供额外描述或例句，请根据角色名称「${角色名称}」的典型形象与常见表达特征，提炼并生成一段可直接用于文风模仿的角色说明。`,
    '要求：',
    '1. 涵盖角色的性格特点、说话口吻、用词习惯、句式节奏与情绪姿态。',
    '2. 语言自然凝练，80~180 字左右，直接输出角色说明正文，不要包含标题、序号或多余解释。',
  ].join('\n')

  let 请求结果 = await 流式请求({
    openai客户端,
    模型名称: 模型配置.modelName,
    温度: 0.75,
    消息列表: [
      {
        role: 'system',
        content: '你是一个角色文风设定助手。只输出角色说明正文，不要输出 Markdown 标题、引号或额外客套话。',
      },
      { role: 'user', content: 用户提示 },
    ],
  })

  let 生成文本 = 请求结果.完整文本.trim()
  if (生成文本 === '') throw new Error('AI 未返回有效内容，请重试')
  return { description: 生成文本 }
}

/**
 * 为「添加示例」弹窗提供单句或批量 AI 生成能力：
 * - 若示例池和弹窗已有输入均为空：仅根据角色名称与角色说明冷启动生成；
 * - 若存在已知句子：将已知句子原文与心理学文风透镜分析结果一并交给 AI 生成高度一致的新例句。
 */
export async function AI生成示例(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleId: string; existingInputs: string[]; count: number },
): Promise<{ sentences: string[]; lensSummary: string }> {
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'lens_summary'])
    .where('id', '=', 输入.roleId)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) throw new Error('角色不存在')

  let 模型配置 = await 读取AI模型配置(数据库, 用户id)
  if (模型配置 === null) {
    throw new Error('请先点击右上角「AI 模型配置」填写接口地址、API Key 和模型名称。')
  }

  let 池中条目 = await 数据库
    .selectFrom('style_example')
    .select('content')
    .where('role_id', '=', 角色.id)
    .where('enabled', '=', 1)
    .execute()

  let 去重集合 = new Set<string>()
  let 已知句子列表: string[] = []
  for (let 行 of 池中条目) {
    let 文本 = 行.content.trim()
    if (文本 !== '' && 去重集合.has(文本) === false) {
      去重集合.add(文本)
      已知句子列表.push(文本)
    }
  }
  for (let 输入句 of 输入.existingInputs) {
    let 文本 = 输入句.trim()
    if (文本 !== '' && 去重集合.has(文本) === false) {
      去重集合.add(文本)
      已知句子列表.push(文本)
    }
  }

  let openai客户端 = new OpenAI({ apiKey: 模型配置.apiKey, baseURL: 模型配置.baseUrl, dangerouslyAllowBrowser: true })

  let 目标数量 = Math.max(1, Math.min(30, 输入.count))
  let 更新摘要 = 角色.lens_summary

  let 角色说明 = 角色.description.trim()
  let 用户提示: string
  if (已知句子列表.length === 0) {
    用户提示 = [
      `角色名称：${角色.name}`,
      ...(角色说明 !== '' ? [`角色说明：${角色说明}`] : []),
      '',
      角色说明 !== ''
        ? `当前该角色还没有任何示例句，请严格根据上述角色名称与角色说明，围绕不同的日常场景、话题或对话意图，生成 ${目标数量} 条极具代表性的例句。`
        : `当前该角色还没有任何示例句和详细说明，请根据角色名称「${角色.name}」的常见印象与表达风格，围绕不同的日常场景、话题或对话意图，生成 ${目标数量} 条极具代表性的例句。`,
      '要求：',
      '1. 充分体现角色的性格、口吻、用词习惯与情绪姿态，避免千篇一律的“AI 腔”。',
      '2. 仅返回 JSON 对象，格式例如：{"sentences": ["句子1", "句子2"]}。',
    ].join('\n')
  } else {
    let 透镜 = new 心理学文风透镜({
      openai客户端,
      模型名称: 模型配置.modelName,
      是否支持函数调用: 模型配置.supportsToolCall,
    })

    let 抽样分析句 = 均匀抽样(已知句子列表, 5)
    let 分析片段列表: string[] = []
    let 透镜上下文 = 角色说明 !== '' ? `角色「${角色.name}」：${角色说明}` : `角色「${角色.name}」`
    for (let 句 of 抽样分析句) {
      let 观察样本 = await 透镜.观察({ 文本: 句, 上下文提示: 透镜上下文 })
      分析片段列表.push(`例句「${句}」的分析：\n${格式化心理学快照(观察样本.导出快照())}`)
    }
    更新摘要 = 分析片段列表[0] ?? 角色.lens_summary
    await 数据库
      .updateTable('style_role')
      .set({ lens_summary: 更新摘要, updated_at: 现在时间() })
      .where('id', '=', 角色.id)
      .execute()

    let 展示参考句 = 均匀抽样(已知句子列表, 15)
    用户提示 = [
      `角色名称：${角色.name}`,
      ...(角色说明 !== '' ? [`角色说明：${角色说明}`] : []),
      '',
      '已知参考例句原文：',
      ...展示参考句.map((句, 索引): string => `${索引 + 1}. ${句}`),
      '',
      '心理学文风透镜分析：',
      ...分析片段列表,
      '',
      `请结合角色信息、参考例句原文和心理学文风分析，围绕不同的日常场景或话题，生成 ${目标数量} 条风格高度一致的新例句。`,
      '要求：',
      '1. 保留参考例句的语气、句式节奏、标点习惯、口癖与情绪姿态。',
      '2. 切换不同话题和场景，不要重复复述已有例句。',
      '3. 仅返回 JSON 对象，格式例如：{"sentences": ["句子1", "句子2"]}。',
    ].join('\n')
  }

  let 请求结果 = await 流式请求({
    openai客户端,
    模型名称: 模型配置.modelName,
    温度: 0.85,
    消息列表: [
      {
        role: 'system',
        content:
          '你是一个文风模仿语料生成器。只输出一个合法的 JSON 对象，格式为 {"sentences": ["句子1", "句子2"]}，不要输出任何额外解释或多余文本。',
      },
      { role: 'user', content: 用户提示 },
    ],
  })

  if (请求结果.完整文本.trim() === '') throw new Error('AI 未返回有效内容，请重试')

  let 提取对象 = 从文本提取结果(请求结果.完整文本, 生成例句结果Schema)
  if (提取对象 === null) throw new Error('AI 返回内容格式无效，未能解析出例句列表，请重试')

  let 解析结果 = 生成例句结果Schema.parse(提取对象)
  let 过滤后: string[] = []
  for (let 句 of 解析结果.sentences) {
    if (去重集合.has(句) === true) continue
    去重集合.add(句)
    过滤后.push(句)
    if (过滤后.length >= 目标数量) break
  }

  if (过滤后.length === 0) throw new Error('AI 生成的例句与已有内容重复，请重试')
  return { sentences: 过滤后, lensSummary: 更新摘要 }
}

export async function 按角色名抽取文风提示(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleName: string; count: number },
): Promise<{ 找到: true; 提示词: string; 角色名: string; 抽取数量: number } | { 找到: false; 可用角色列表: string[] }> {
  let 角色列表 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'lens_summary'])
    .where('user_id', '=', 用户id)
    .orderBy('updated_at', 'desc')
    .execute()

  let 目标名 = 输入.roleName.trim()
  let 目标名小写 = 目标名.toLowerCase()
  let 命中角色 =
    角色列表.find((项): boolean => 项.name === 目标名) ??
    角色列表.find((项): boolean => 项.name.toLowerCase() === 目标名小写) ??
    角色列表.find((项): boolean => 项.name.toLowerCase().includes(目标名小写))

  if (命中角色 === undefined) {
    return { 找到: false, 可用角色列表: 角色列表.map((项): string => 项.name) }
  }

  let 示例行列表 = await 数据库
    .selectFrom('style_example')
    .select(['id', 'role_id', 'content', 'source_type', 'enabled', 'created_at'])
    .where('role_id', '=', 命中角色.id)
    .where('enabled', '=', 1)
    .execute()

  let 条目列表: 示例池条目[] = 示例行列表.map((行): 示例池条目 => {
    return {
      id: 行.id,
      roleId: 行.role_id,
      content: 行.content,
      sourceType: 例句来源类型Schema.parse(行.source_type),
      enabled: 行.enabled !== 0,
      createdAt: 行.created_at,
    }
  })

  let 抽取列表 = 抽取示例池片段(条目列表, 输入.count)
  if (抽取列表.length === 0) {
    throw new Error(`角色「${命中角色.name}」的示例池为空，请先在网页端添加或导入例句。`)
  }

  let 提示词 = 构建文风提示词(
    { 名称: 命中角色.name, 描述: 命中角色.description, 透镜摘要: 命中角色.lens_summary },
    抽取列表,
  )

  return { 找到: true, 提示词, 角色名: 命中角色.name, 抽取数量: 抽取列表.length }
}
