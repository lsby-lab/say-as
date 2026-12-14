import { 流式请求 } from '@lsby/ai-call'
import { Kysely } from 'kysely'
import OpenAI from 'openai'
import {
  AI模型配置,
  AI模型配置Schema,
  例句来源类型,
  例句来源类型Schema,
  文风角色摘要,
  示例池条目,
} from '../../model/style/style-corpus'
import type { DB } from '../../types/db'

function 生成编号(): string {
  return globalThis.crypto.randomUUID()
}

function 现在时间(): string {
  return new Date().toISOString()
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
  if (地址 === '' || 密钥 === '') throw new Error('请先填写接口地址和 API Key')
  let openai客户端 = new OpenAI({ apiKey: 密钥, baseURL: 地址, dangerouslyAllowBrowser: true })
  let 响应 = await openai客户端.models.list()
  let 集合 = new Set<string>()
  for (let 项 of 响应.data) {
    let id = 项.id.trim()
    if (id !== '') 集合.add(id)
  }
  return [...集合].sort((a, b): number => a.localeCompare(b))
}

export async function 列出文风角色(数据库: Kysely<DB>, 用户id: string): Promise<文风角色摘要[]> {
  let 角色列表 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'lens_summary', 'updated_at'])
    .where('user_id', '=', 用户id)
    .orderBy('updated_at', 'desc')
    .execute()

  if (角色列表.length === 0) return []

  let 角色id列表 = 角色列表.map((项): string => 项.id)
  let 示例列表 = await 数据库
    .selectFrom('style_example')
    .select(['role_id', 'source_type', 'enabled'])
    .where('role_id', 'in', 角色id列表)
    .execute()

  let 统计映射 = new Map<
    string,
    { totalCount: number; enabledCount: number; rawCount: number; aiCount: number; manualCount: number }
  >()
  for (let 角色 of 角色列表) {
    统计映射.set(角色.id, { totalCount: 0, enabledCount: 0, rawCount: 0, aiCount: 0, manualCount: 0 })
  }
  for (let 示例 of 示例列表) {
    let 计数 = 统计映射.get(示例.role_id)
    if (计数 === undefined) continue
    计数.totalCount += 1
    if (示例.enabled !== 0) 计数.enabledCount += 1
    let 来源 = 例句来源类型Schema.parse(示例.source_type)
    switch (来源) {
      case '原始语料':
        计数.rawCount += 1
        break
      case 'AI扩写':
        计数.aiCount += 1
        break
      case '手动添加':
        计数.manualCount += 1
        break
    }
  }

  return 角色列表.map((角色): 文风角色摘要 => {
    let 计数 = 统计映射.get(角色.id) ?? { totalCount: 0, enabledCount: 0, rawCount: 0, aiCount: 0, manualCount: 0 }
    return {
      id: 角色.id,
      name: 角色.name,
      description: 角色.description,
      lensSummary: 角色.lens_summary,
      ...计数,
      updatedAt: 角色.updated_at,
    }
  })
}

export async function 获取文风角色详情(
  数据库: Kysely<DB>,
  用户id: string,
  角色id: string,
): Promise<{ 角色: 文风角色摘要; 示例列表: 示例池条目[] } | null> {
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select(['id', 'name', 'description', 'lens_summary', 'updated_at'])
    .where('id', '=', 角色id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) return null

  let 示例行列表 = await 数据库
    .selectFrom('style_example')
    .select(['id', 'role_id', 'content', 'source_type', 'enabled', 'created_at'])
    .where('role_id', '=', 角色.id)
    .orderBy('created_at', 'desc')
    .execute()

  let 示例列表: 示例池条目[] = 示例行列表.map((行): 示例池条目 => {
    return {
      id: 行.id,
      roleId: 行.role_id,
      content: 行.content,
      sourceType: 例句来源类型Schema.parse(行.source_type),
      enabled: 行.enabled !== 0,
      createdAt: 行.created_at,
    }
  })

  let 计数 = {
    totalCount: 示例列表.length,
    enabledCount: 示例列表.filter((项): boolean => 项.enabled).length,
    rawCount: 示例列表.filter((项): boolean => 项.sourceType === '原始语料').length,
    aiCount: 示例列表.filter((项): boolean => 项.sourceType === 'AI扩写').length,
    manualCount: 示例列表.filter((项): boolean => 项.sourceType === '手动添加').length,
  }

  return {
    角色: {
      id: 角色.id,
      name: 角色.name,
      description: 角色.description,
      lensSummary: 角色.lens_summary,
      ...计数,
      updatedAt: 角色.updated_at,
    },
    示例列表,
  }
}

export async function 创建文风角色(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { name: string; description: string },
): Promise<{ id: string }> {
  let 名称 = 输入.name.trim()
  let 说明 = 输入.description.trim()
  if (名称 === '') throw new Error('角色名称不能为空')
  if (说明 === '') throw new Error('角色说明不能为空')

  let 重名 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('user_id', '=', 用户id)
    .where('name', '=', 名称)
    .executeTakeFirst()
  if (重名 !== undefined) throw new Error(`已存在同名角色「${名称}」`)

  let id = 生成编号()
  await 数据库
    .insertInto('style_role')
    .values({ id, user_id: 用户id, name: 名称, description: 说明, lens_summary: '', updated_at: 现在时间() })
    .execute()
  return { id }
}

export async function 更新文风角色(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleId: string; name: string; description: string },
): Promise<void> {
  let 名称 = 输入.name.trim()
  let 说明 = 输入.description.trim()
  if (名称 === '') throw new Error('角色名称不能为空')
  if (说明 === '') throw new Error('角色说明不能为空')

  let 已有 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('id', '=', 输入.roleId)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (已有 === undefined) throw new Error('角色不存在')

  let 重名 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('user_id', '=', 用户id)
    .where('name', '=', 名称)
    .where('id', '!=', 输入.roleId)
    .executeTakeFirst()
  if (重名 !== undefined) throw new Error(`已存在同名角色「${名称}」`)

  await 数据库
    .updateTable('style_role')
    .set({ name: 名称, description: 说明, updated_at: 现在时间() })
    .where('id', '=', 输入.roleId)
    .execute()
}

export async function 删除文风角色(数据库: Kysely<DB>, 用户id: string, 角色id: string): Promise<void> {
  await 数据库.deleteFrom('style_example').where('role_id', '=', 角色id).execute()
  await 数据库.deleteFrom('style_role').where('id', '=', 角色id).where('user_id', '=', 用户id).execute()
}

export async function 添加单条示例(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleId: string; content: string },
): Promise<{ id: string }> {
  let 内容 = 输入.content.trim()
  if (内容 === '') throw new Error('例句内容不能为空')

  let 角色 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('id', '=', 输入.roleId)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) throw new Error('角色不存在')

  let id = 生成编号()
  await 数据库
    .insertInto('style_example')
    .values({ id, role_id: 输入.roleId, content: 内容, source_type: '手动添加', enabled: 1 })
    .execute()
  await 数据库.updateTable('style_role').set({ updated_at: 现在时间() }).where('id', '=', 输入.roleId).execute()
  return { id }
}

export async function 批量添加示例(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleId: string; items: { content: string; sourceType: 例句来源类型 }[] },
): Promise<{ 新增数量: number }> {
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('id', '=', 输入.roleId)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) throw new Error('角色不存在')

  let 已有条目 = await 数据库.selectFrom('style_example').select('content').where('role_id', '=', 输入.roleId).execute()
  let 已有集合 = new Set(已有条目.map((项): string => 项.content))

  let 新增数量 = 0
  for (let 项 of 输入.items) {
    let 内容 = 项.content.trim()
    if (内容 === '' || 已有集合.has(内容) === true) continue
    await 数据库
      .insertInto('style_example')
      .values({ id: 生成编号(), role_id: 输入.roleId, content: 内容, source_type: 项.sourceType, enabled: 1 })
      .execute()
    已有集合.add(内容)
    新增数量 += 1
  }

  if (新增数量 > 0) {
    await 数据库.updateTable('style_role').set({ updated_at: 现在时间() }).where('id', '=', 输入.roleId).execute()
  }
  return { 新增数量 }
}

export async function 更新示例条目(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { exampleId: string; content: string; enabled: boolean },
): Promise<void> {
  let 内容 = 输入.content.trim()
  if (内容 === '') throw new Error('例句内容不能为空')

  let 行 = await 数据库
    .selectFrom('style_example')
    .innerJoin('style_role', 'style_role.id', 'style_example.role_id')
    .select(['style_example.id', 'style_role.id as role_id'])
    .where('style_example.id', '=', 输入.exampleId)
    .where('style_role.user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) throw new Error('示例条目不存在')

  await 数据库
    .updateTable('style_example')
    .set({ content: 内容, enabled: 输入.enabled ? 1 : 0 })
    .where('id', '=', 输入.exampleId)
    .execute()
  await 数据库.updateTable('style_role').set({ updated_at: 现在时间() }).where('id', '=', 行.role_id).execute()
}

export async function 删除示例条目(数据库: Kysely<DB>, 用户id: string, 示例id: string): Promise<void> {
  let 行 = await 数据库
    .selectFrom('style_example')
    .innerJoin('style_role', 'style_role.id', 'style_example.role_id')
    .select(['style_example.id', 'style_role.id as role_id'])
    .where('style_example.id', '=', 示例id)
    .where('style_role.user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) return
  await 数据库.deleteFrom('style_example').where('id', '=', 示例id).execute()
  await 数据库.updateTable('style_role').set({ updated_at: 现在时间() }).where('id', '=', 行.role_id).execute()
}

export async function 清空AI扩写示例(数据库: Kysely<DB>, 用户id: string, 角色id: string): Promise<void> {
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('id', '=', 角色id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) throw new Error('角色不存在')

  await 数据库.deleteFrom('style_example').where('role_id', '=', 角色id).where('source_type', '=', 'AI扩写').execute()
  await 数据库.updateTable('style_role').set({ updated_at: 现在时间() }).where('id', '=', 角色id).execute()
}
