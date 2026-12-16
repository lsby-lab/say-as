import { 从文本提取结果, 流式请求 } from '@lsby/ai-call'
import { 可选风格参数Schema, type 可选风格参数配置 } from '@lsby/writing-style-benchmark-ir-pipeline'
import { Kysely } from 'kysely'
import OpenAI from 'openai'
import { z } from 'zod'
import { 生成随机风格参数, 规范化可选风格参数 } from '../../model/style/runtime/random-style'
import { AI模型配置, AI模型配置Schema, 文风角色摘要, 默认角色生成提示词 } from '../../model/style/style-role-contract'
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

function 解析风格参数JSON(原始: string): 可选风格参数配置 {
  let parsed: unknown = JSON.parse(原始)
  return 可选风格参数Schema.parse(parsed)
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
  if (地址 === '' || 密钥 === '' || 模型 === '') {
    return { 成功: false, 消息: '请先填写接口地址、API Key 和模型名称' }
  }
  try {
    let openai客户端 = new OpenAI({ apiKey: 密钥, baseURL: 地址, dangerouslyAllowBrowser: true })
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
    apiKey: 密钥,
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
  输入: { name: string; description: string; styleParams: 可选风格参数配置 },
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

  let 规范化参数 = 规范化可选风格参数(可选风格参数Schema.parse(输入.styleParams))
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
    styleParams?: 可选风格参数配置 | undefined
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
      ? 规范化可选风格参数(可选风格参数Schema.parse(输入.styleParams))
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

/**
 * 使用 @lsby/ai-call 根据随机抽取或当前传入的风格参数，调用用户配置的 AI 生成角色名称与简介描述。
 */
export async function 生成随机或AI角色描述(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { randomize: boolean; styleParams?: 可选风格参数配置 | undefined },
): Promise<{ styleParams: 可选风格参数配置; suggestedName: string; description: string }> {
  let ai配置 = await 读取AI模型配置(数据库, 用户id)
  if (ai配置 === null) {
    throw new Error('请先在「AI 模型配置」中配置并保存模型连接信息')
  }

  let 目标参数: 可选风格参数配置
  if (输入.randomize) {
    let 随机全量 = 生成随机风格参数()
    目标参数 = {
      权力差: 随机全量.权力差,
      社交距离: 随机全量.社交距离,
      内容: 随机全量.内容,
      话语: 随机全量.话语,
      礼貌: 随机全量.礼貌,
      言语行为: 随机全量.言语行为,
      评价: 随机全量.评价,
      裁剪: 随机全量.裁剪,
      词汇: 随机全量.词汇,
      韵律: 随机全量.韵律,
    }
  } else {
    目标参数 = 规范化可选风格参数(可选风格参数Schema.parse(输入.styleParams ?? {}))
  }

  let openai客户端 = new OpenAI({ apiKey: ai配置.apiKey, baseURL: ai配置.baseUrl, dangerouslyAllowBrowser: true })
  let 基础提示 = await 读取角色生成提示词(数据库, 用户id)
  let 系统提示 = [
    基础提示,
    '严格只输出纯 JSON 对象，格式为：{"suggestedName":"2-6字角色名或外号","description":"30-80字的人格姿态与语言风格描述"}，不要输出多余说明或代码块。',
  ].join('\n')
  let 用户提示 = `风格参数：\n${JSON.stringify(目标参数, null, 2)}`

  let 请求结果 = await 流式请求({
    openai客户端,
    模型名称: ai配置.modelName,
    消息列表: [
      { role: 'system', content: 系统提示 },
      { role: 'user', content: 用户提示 },
    ],
  })

  let 提取 = 从文本提取结果(请求结果.完整文本, 生成描述输出Schema)
  if (提取 === null) {
    throw new Error('AI 未返回符合格式的角色名称与简介 JSON')
  }
  let 解析后 = 生成描述输出Schema.parse(提取)

  let 完整参数: 可选风格参数配置 = { ...目标参数, 心理与姿态描述: 解析后.description }

  return { styleParams: 完整参数, suggestedName: 解析后.suggestedName, description: 解析后.description }
}
