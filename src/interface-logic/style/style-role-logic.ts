import { 从文本提取结果, 流式请求 } from '@lsby/ai-call'
import { Kysely } from 'kysely'
import OpenAI from 'openai'
import { z } from 'zod'
import {
  合并风格参数,
  按句长倾向生成区间,
  生成随机风格参数,
  规范化可选风格参数,
  风格参数选项字典,
} from '../../model/style/runtime/random-style'
import {
  AI模型配置,
  AI模型配置Schema,
  可选风格参数V3Schema,
  文风角色摘要,
  默认角色生成提示词,
  type 可选风格参数V3,
} from '../../model/style/style-role-contract'
import type { DB } from '../../types/db'

function 生成编号(): string {
  return globalThis.crypto.randomUUID()
}

function 现在时间(): string {
  return new Date().toISOString()
}

function 格式化时间(值: string | Date): string {
  return typeof 值 === 'string' ? 值 : 值.toISOString()
}

export function 解析风格参数JSON(原始: string): 可选风格参数V3 {
  return 可选风格参数V3Schema.parse(JSON.parse(原始))
}

export async function 读取AI模型配置(数据库: Kysely<DB>, 用户id: string): Promise<AI模型配置 | null> {
  let 行 = await 数据库
    .selectFrom('ai_provider_config')
    .select(['base_url', 'api_key', 'model_name', 'supports_tool_call'])
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) return null
  return AI模型配置Schema.parse({
    baseUrl: 行.base_url,
    apiKey: 行.api_key,
    modelName: 行.model_name,
    supportsToolCall: 行.supports_tool_call !== 0,
  })
}

export async function 保存AI模型配置(数据库: Kysely<DB>, 用户id: string, 配置: AI模型配置): Promise<void> {
  let 校验后 = AI模型配置Schema.parse(配置)
  let 时间 = 现在时间()
  let 已有 = await 数据库.selectFrom('ai_provider_config').select('id').where('user_id', '=', 用户id).executeTakeFirst()
  if (已有 === undefined) {
    await 数据库
      .insertInto('ai_provider_config')
      .values({
        id: 生成编号(),
        user_id: 用户id,
        base_url: 校验后.baseUrl,
        api_key: 校验后.apiKey,
        model_name: 校验后.modelName,
        supports_tool_call: 校验后.supportsToolCall ? 1 : 0,
        updated_at: 时间,
      })
      .execute()
    return
  }
  await 数据库
    .updateTable('ai_provider_config')
    .set({
      base_url: 校验后.baseUrl,
      api_key: 校验后.apiKey,
      model_name: 校验后.modelName,
      supports_tool_call: 校验后.supportsToolCall ? 1 : 0,
      updated_at: 时间,
    })
    .where('id', '=', 已有.id)
    .execute()
}

export async function 读取角色生成提示词(数据库: Kysely<DB>, 用户id: string): Promise<string> {
  let 行 = await 数据库
    .selectFrom('user_config')
    .select(['role_prompt'])
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  let 自定义 = 行?.role_prompt.trim() ?? ''
  return 自定义 !== '' ? 自定义 : 默认角色生成提示词
}

export async function 保存角色生成提示词(数据库: Kysely<DB>, 用户id: string, 提示词: string): Promise<void> {
  let 规范化 = 提示词.trim() === 默认角色生成提示词.trim() ? '' : 提示词.trim()
  await 数据库.updateTable('user_config').set({ role_prompt: 规范化 }).where('user_id', '=', 用户id).execute()
}

export async function 测试AI模型连接(输入: {
  baseUrl: string
  apiKey: string
  modelName: string
}): Promise<{ 成功: boolean; 消息: string }> {
  let 地址 = 输入.baseUrl.trim()
  let 密钥 = 输入.apiKey.trim()
  let 模型 = 输入.modelName.trim()
  if (地址 === '' || 模型 === '') {
    return { 成功: false, 消息: '请先填写接口地址和模型名称' }
  }
  try {
    let openai客户端 = new OpenAI({
      apiKey: 密钥 === '' ? 'unused' : 密钥,
      baseURL: 地址,
      dangerouslyAllowBrowser: true,
    })
    await 流式请求({ openai客户端, 模型名称: 模型, 最大输出token: 1, 消息列表: [{ role: 'user', content: 'ping' }] })
    return { 成功: true, 消息: '连接正常' }
  } catch (错误) {
    return { 成功: false, 消息: 错误 instanceof Error ? 错误.message : String(错误) }
  }
}

export async function 获取AI模型列表(输入: { baseUrl: string; apiKey: string }): Promise<string[]> {
  let 地址 = 输入.baseUrl.trim()
  let 密钥 = 输入.apiKey.trim()
  let openai客户端 = new OpenAI({
    apiKey: 密钥 === '' ? 'unused' : 密钥,
    ...(地址 !== '' ? { baseURL: 地址 } : {}),
    dangerouslyAllowBrowser: true,
  })
  let 响应 = await openai客户端.models.list()
  let 集合 = new Set<string>()
  for (let 项 of 响应.data) {
    let id = 项.id.trim()
    if (id !== '') 集合.add(id)
  }
  return [...集合].sort((a, b) => a.localeCompare(b))
}

export async function 列出文风角色(数据库: Kysely<DB>, 用户id: string): Promise<文风角色摘要[]> {
  let 行列表 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'style_params', 'updated_at'])
    .where('user_id', '=', 用户id)
    .orderBy('updated_at', 'desc')
    .execute()

  return 行列表.map((行) => ({
    id: 行.id,
    name: 行.name,
    description: 行.description,
    styleParams: 解析风格参数JSON(行.style_params),
    updatedAt: 格式化时间(行.updated_at),
  }))
}

export async function 获取文风角色详情(
  数据库: Kysely<DB>,
  用户id: string,
  角色id: string,
): Promise<{ 角色: 文风角色摘要 } | null> {
  let 行 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'style_params', 'updated_at'])
    .where('id', '=', 角色id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()

  if (行 === undefined) return null

  return {
    角色: {
      id: 行.id,
      name: 行.name,
      description: 行.description,
      styleParams: 解析风格参数JSON(行.style_params),
      updatedAt: 格式化时间(行.updated_at),
    },
  }
}

export async function 按角色名查找文风角色(
  数据库: Kysely<DB>,
  用户id: string,
  角色名: string,
): Promise<文风角色摘要 | null> {
  let 目标 = 角色名.trim().toLowerCase()
  let 全部 = await 列出文风角色(数据库, 用户id)
  let 精确 = 全部.find((r) => r.name.trim().toLowerCase() === 目标)
  if (精确 !== undefined) return 精确
  let 模糊 = 全部.find((r) => r.name.trim().toLowerCase().includes(目标))
  return 模糊 ?? null
}

export async function 创建文风角色(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { name: string; description: string; styleParams: 可选风格参数V3 },
): Promise<{ id: string }> {
  let 名称 = 输入.name.trim()
  if (名称 === '') throw new Error('角色名称不能为空')

  let 描述 = 输入.description.trim()
  if (描述 === '') throw new Error('角色描述不能为空')

  let 已有 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('user_id', '=', 用户id)
    .where('name', '=', 名称)
    .executeTakeFirst()
  if (已有 !== undefined) throw new Error(`角色「${名称}」已存在`)

  let 规范化参数 = 规范化可选风格参数(可选风格参数V3Schema.parse(输入.styleParams))
  let id = 生成编号()
  let 时间 = 现在时间()

  await 数据库
    .insertInto('style_role')
    .values({
      id,
      user_id: 用户id,
      name: 名称,
      description: 描述,
      style_params: JSON.stringify(规范化参数),
      updated_at: 时间,
    })
    .execute()

  return { id }
}

export async function 更新文风角色(
  数据库: Kysely<DB>,
  用户id: string,
  输入: {
    id: string
    name?: string | undefined
    description?: string | undefined
    styleParams?: 可选风格参数V3 | undefined
  },
): Promise<void> {
  let 已有 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'style_params'])
    .where('id', '=', 输入.id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (已有 === undefined) throw new Error('角色不存在或无权操作')

  let 新名称 = 输入.name !== undefined ? 输入.name.trim() : 已有.name
  if (新名称 === '') throw new Error('角色名称不能为空')

  let 新描述 = 输入.description !== undefined ? 输入.description.trim() : 已有.description
  if (新描述 === '') throw new Error('角色描述不能为空')

  if (新名称 !== 已有.name) {
    let 同名 = await 数据库
      .selectFrom('style_role')
      .select('id')
      .where('user_id', '=', 用户id)
      .where('name', '=', 新名称)
      .where('id', '!=', 输入.id)
      .executeTakeFirst()
    if (同名 !== undefined) throw new Error(`角色「${新名称}」已存在`)
  }

  let 新参数 =
    输入.styleParams !== undefined
      ? 规范化可选风格参数(可选风格参数V3Schema.parse(输入.styleParams))
      : 解析风格参数JSON(已有.style_params)

  await 数据库
    .updateTable('style_role')
    .set({ name: 新名称, description: 新描述, style_params: JSON.stringify(新参数), updated_at: 现在时间() })
    .where('id', '=', 输入.id)
    .where('user_id', '=', 用户id)
    .execute()
}

export async function 删除文风角色(数据库: Kysely<DB>, 用户id: string, 角色id: string): Promise<void> {
  await 数据库.deleteFrom('style_role').where('id', '=', 角色id).where('user_id', '=', 用户id).execute()
}

let 生成描述输出Schema = z
  .object({ suggestedName: z.string().trim().min(1), description: z.string().trim().min(1) })
  .strict()

let 宽松角色生成输出Schema = z.object({
  suggestedName: z.string().trim().min(1),
  description: z.string().trim().min(1),
  styleParams: z.record(z.unknown()),
})

function 清理AI生成的风格参数(原始: unknown): Record<string, unknown> {
  if (typeof 原始 !== 'object' || 原始 === null || Array.isArray(原始)) return {}
  let 清理结果: Record<string, unknown> = {}
  for (let [理论键, 理论值] of Object.entries(原始)) {
    if (理论值 === null || 理论值 === undefined || 理论值 === '') continue
    if (理论键 === '风格例句' && Array.isArray(理论值)) {
      let 有效例句 = 理论值.filter((项): 项 is string => typeof 项 === 'string' && 项.trim() !== '')
      if (有效例句.length > 0) 清理结果[理论键] = 有效例句
      continue
    }
    if (typeof 理论值 !== 'object' || Array.isArray(理论值)) continue
    let 子对象: Record<string, unknown> = {}
    for (let [字段键, 字段值] of Object.entries(理论值)) {
      if (字段值 === undefined || 字段值 === '') continue
      if (字段值 === null) {
        if (理论键 === '内容' && 字段键 === '闲笔数量区间') 子对象[字段键] = null
        continue
      }
      子对象[字段键] = 字段值
    }
    if (Object.keys(子对象).length > 0) 清理结果[理论键] = 子对象
  }
  return 清理结果
}

function 修正生成后参数(目标: 可选风格参数V3, 补丁?: 可选风格参数V3): 可选风格参数V3 {
  let 结果: 可选风格参数V3 = { ...目标 }
  if (结果.语域 !== undefined) {
    结果.语域 = {
      ...结果.语域,
      ...(结果.语域.权力差 !== undefined
        ? { 权力差: Math.round(Math.max(-1, Math.min(1, 结果.语域.权力差)) * 100) / 100 }
        : {}),
      ...(结果.语域.社交距离 !== undefined
        ? { 社交距离: Math.round(Math.max(0, Math.min(1, 结果.语域.社交距离)) * 100) / 100 }
        : {}),
    }
  }
  if (结果.韵律?.句长倾向 !== undefined) {
    let 句长变化了 = 补丁?.韵律?.句长倾向 !== undefined && 补丁.韵律.典型句长区间 === undefined
    if (结果.韵律.典型句长区间 === undefined || 句长变化了) {
      结果.韵律 = { ...结果.韵律, 典型句长区间: 按句长倾向生成区间(结果.韵律.句长倾向) }
    }
  }
  return 规范化可选风格参数(可选风格参数V3Schema.parse(结果))
}

/**
 * 使用 @lsby/ai-call 根据随机抽取（含 AI 一致性分析微调）、灵感描述或当前传入的风格参数，调用用户配置的 AI 生成角色配置、名称与简介。
 */
export async function 生成随机或AI角色描述(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { randomize: boolean; inspiration?: string | undefined; styleParams?: 可选风格参数V3 | undefined },
): Promise<{ styleParams: 可选风格参数V3; suggestedName: string; description: string }> {
  let ai配置 = await 读取AI模型配置(数据库, 用户id)
  if (ai配置 === null) {
    throw new Error('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
  }

  let 已有角色行 = await 数据库.selectFrom('style_role').select('name').where('user_id', '=', 用户id).execute()
  let 已有角色名列表 = 已有角色行.map((行) => 行.name)
  let 避重说明 = 已有角色名列表.length > 0 ? `已有角色名称（请勿重复或雷同）：${已有角色名列表.join('、')}` : ''

  let openai客户端 = new OpenAI({
    apiKey: ai配置.apiKey === '' ? 'unused' : ai配置.apiKey,
    baseURL: ai配置.baseUrl,
    dangerouslyAllowBrowser: true,
  })
  let 基础提示 = await 读取角色生成提示词(数据库, 用户id)
  let 灵感文本 = 输入.inspiration?.trim() ?? ''

  if (灵感文本 !== '' || 输入.randomize) {
    let 参数字典说明 = [
      'styleParams 可选字段与合法枚举值如下（严禁编造字典之外的枚举值）：',
      '- 重要原则：并不是所有参数都需要填满！如果某些情境参数（如 语域.权力差、语域.社交距离、语域.语式媒介、礼貌.缓冲倾向、行为.情绪波动幅度 等）应该随对话对象或场景动态变化，请直接省略该字段不要写，留待实际写作时由调用模型临场决定（不要对普通字段填 null，只有 内容.闲笔数量区间 可填 null）。',
      '- 语域.权力差: -1 到 1 之间的小数（负数表示说话人居下/晚辈/卑微，正数表示居上/主导/权威，0 表示平等）',
      '- 语域.社交距离: 0 到 1 之间的小数（0 表示极亲密，1 表示极疏远）',
      '- 内容.转写去修辞: 布尔值 true 或 false',
      '- 内容.闲笔数量区间: [最小整数, 最大正整数] 或 null（null 表示关闭现场闲笔）',
      '- 礼貌.面子威胁度权重: {"低": 0~1小数, "中": 0~1小数, "高": 0~1小数}',
      '- 扩展.最大卫星数: 0~5 的整数',
      '- 韵律.典型句长区间: [最小正整数, 最大正整数]',
      `- 其他嵌套枚举字典（其中 允许行为列表 / 允许卫星类型 为非空数组）：${JSON.stringify(风格参数选项字典)}`,
    ].join('\n')

    let 原始随机参数: 可选风格参数V3 | undefined
    let 用户提示段落: string[] = []
    if (灵感文本 !== '') {
      用户提示段落.push(`用户灵感描述：「${灵感文本}」`)
      用户提示段落.push(
        '请根据该灵感构思一套自洽的 styleParams（随具体对话对象变化的字段可以留空不写，不必全部填满），以及现代白话的风格标签名和白话简介。',
      )
    } else {
      原始随机参数 = 生成随机风格参数()
      用户提示段落.push(`原始随机风格参数：\n${JSON.stringify(原始随机参数, null, 2)}`)
      用户提示段落.push(
        '请先对这组随机参数做一致性分析：如果发现明显自相矛盾或难以成立的组合，请在 styleParams 中微调冲突字段（尽量保留原本的反差趣味）；如果认为某些关系/情境维度更适合在具体对话时动态决定，也可以保留或省略。然后基于最终参数生成现代白话的风格标签名和白话简介。',
      )
    }
    if (避重说明 !== '') 用户提示段落.push(避重说明)

    let 系统提示 = [
      基础提示,
      参数字典说明,
      '严格只输出纯 JSON 对象，不要输出多余说明或代码块。格式如下：',
      '{"suggestedName":"2-6字现代白话风格标签或外号","description":"30-80字大白话性格与说话习惯描述","styleParams":{...}}',
    ].join('\n')

    let 请求结果 = await 流式请求({
      openai客户端,
      模型名称: ai配置.modelName,
      消息列表: [
        { role: 'system', content: 系统提示 },
        { role: 'user', content: 用户提示段落.join('\n\n') },
      ],
    })

    let 提取 = 从文本提取结果(请求结果.完整文本, 宽松角色生成输出Schema)
    if (提取 === null) {
      console.warn('[say-as] AI 角色生成原始输出解析失败:', 请求结果.完整文本)
      let 预览 = 请求结果.完整文本.replace(/\s+/gu, ' ').slice(0, 160)
      throw new Error(`AI 未返回符合格式的角色参数、名称与简介 JSON（原始返回：${预览}）`)
    }
    let 解析基础 = 宽松角色生成输出Schema.parse(提取)
    let 清理后参数 = 清理AI生成的风格参数(解析基础.styleParams)
    let 参数校验 = 可选风格参数V3Schema.safeParse(清理后参数)
    if (参数校验.success === false) {
      console.warn('[say-as] AI 角色生成参数校验失败:', {
        问题列表: 参数校验.error.issues,
        清理后参数,
        原始文本: 请求结果.完整文本,
      })
      let 详情 = 参数校验.error.issues
        .slice(0, 3)
        .map((项) => `${项.path.length > 0 ? 项.path.join('.') : 'styleParams'}: ${项.message}`)
        .join('；')
      throw new Error(`AI 生成的风格参数校验失败（${详情}）`)
    }
    let 合并前 = 原始随机参数 !== undefined ? 合并风格参数(原始随机参数, 参数校验.data) : 参数校验.data
    let 最终参数 = 修正生成后参数(合并前, 参数校验.data)
    return { styleParams: 最终参数, suggestedName: 解析基础.suggestedName, description: 解析基础.description }
  }

  let 目标参数 = 规范化可选风格参数(可选风格参数V3Schema.parse(输入.styleParams ?? {}))
  let 系统提示 = [
    基础提示,
    '严格只输出纯 JSON 对象，格式为：{"suggestedName":"2-6字现代白话风格标签或外号","description":"30-80字大白话性格与说话习惯描述"}，不要输出多余说明或代码块。',
  ].join('\n')
  let 用户提示段落 = [`风格参数：\n${JSON.stringify(目标参数, null, 2)}`]
  if (避重说明 !== '') 用户提示段落.push(避重说明)

  let 请求结果 = await 流式请求({
    openai客户端,
    模型名称: ai配置.modelName,
    消息列表: [
      { role: 'system', content: 系统提示 },
      { role: 'user', content: 用户提示段落.join('\n\n') },
    ],
  })

  let 提取 = 从文本提取结果(请求结果.完整文本, 生成描述输出Schema)
  if (提取 === null) {
    throw new Error('AI 未返回符合格式的角色名称与简介 JSON')
  }
  let 解析后 = 生成描述输出Schema.parse(提取)

  return { styleParams: 目标参数, suggestedName: 解析后.suggestedName, description: 解析后.description }
}
