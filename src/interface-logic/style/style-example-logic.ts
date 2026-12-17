import { Kysely } from 'kysely'
import OpenAI from 'openai'
import { z } from 'zod'
import * as zMcp from 'zod-mcp'
import type { 角色例句 } from '../../model/style/style-role-contract'
import type { DB } from '../../types/db'
import { 受控结构化AI调用, 格式化校验错误 } from './style-ai-call-helper'
import { 解析风格参数JSON, 读取AI模型配置 } from './style-role-logic'

function 格式化时间(值: string | Date): string {
  return typeof 值 === 'string' ? 值 : 值.toISOString()
}

export async function 列出角色例句(数据库: Kysely<DB>, 用户id: string, 角色id: string): Promise<角色例句[]> {
  let 行列表 = await 数据库
    .selectFrom('style_example')
    .select(['id', 'role_id', 'content', 'created_at'])
    .where('user_id', '=', 用户id)
    .where('role_id', '=', 角色id)
    .orderBy('created_at', 'desc')
    .execute()
  return 行列表.map((行) => ({
    id: 行.id,
    roleId: 行.role_id,
    content: 行.content,
    createdAt: 格式化时间(行.created_at),
  }))
}

export async function 随机抽取角色例句(
  数据库: Kysely<DB>,
  用户id: string,
  角色id: string,
  最大数量: number = 3,
): Promise<string[]> {
  let 行列表 = await 数据库
    .selectFrom('style_example')
    .select('content')
    .where('user_id', '=', 用户id)
    .where('role_id', '=', 角色id)
    .execute()
  let 池 = 行列表.map((行) => 行.content)
  for (let i = 池.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1))
    let 临时 = 池[i]
    let 目标 = 池[j]
    if (临时 !== undefined && 目标 !== undefined) {
      池[i] = 目标
      池[j] = 临时
    }
  }
  return 池.slice(0, 最大数量)
}

export async function 添加角色例句(
  数据库: Kysely<DB>,
  用户id: string,
  输入: { roleId: string; content: string },
): Promise<{ id: string }> {
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select('id')
    .where('id', '=', 输入.roleId)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) {
    throw new Error('未找到对应的文风角色')
  }
  let id = globalThis.crypto.randomUUID()
  await 数据库
    .insertInto('style_example')
    .values({
      id,
      user_id: 用户id,
      role_id: 输入.roleId,
      content: 输入.content.trim(),
      created_at: new Date().toISOString(),
    })
    .execute()
  return { id }
}

export async function 删除角色例句(数据库: Kysely<DB>, 用户id: string, 例句id: string): Promise<void> {
  await 数据库.deleteFrom('style_example').where('id', '=', 例句id).where('user_id', '=', 用户id).execute()
}

let 生成例句输出Schema = z.object({ example: z.string().trim().min(1) }).strict()

let 例句生成工具JSONSchema = ((): Record<string, unknown> => {
  let 副本: Record<string, unknown> = {
    ...zMcp.toJSONSchema(
      zMcp.object({ example: zMcp.string().trim().min(1).describe('生成的全新自然语言例句') }).strict(),
    ),
  }
  delete 副本['$schema']
  return 副本
})()

/**
 * 根据角色风格参数及随机抽取的已有例句，调用用户配置的 AI 生成一条新的参考例句。
 */
export async function AI生成角色例句(数据库: Kysely<DB>, 用户id: string, 角色id: string): Promise<{ content: string }> {
  let ai配置 = await 读取AI模型配置(数据库, 用户id)
  if (ai配置 === null) {
    throw new Error('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
  }
  let 角色 = await 数据库
    .selectFrom('style_role')
    .select(['name', 'description', 'style_params'])
    .where('id', '=', 角色id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (角色 === undefined) {
    throw new Error('未找到对应的文风角色')
  }

  let 参考例句 = await 随机抽取角色例句(数据库, 用户id, 角色id, 3)
  let 解析参数 = 解析风格参数JSON(角色.style_params)

  let openai客户端 = new OpenAI({
    apiKey: ai配置.apiKey === '' ? 'unused' : ai配置.apiKey,
    baseURL: ai配置.baseUrl,
    dangerouslyAllowBrowser: true,
  })
  let 系统提示 = [
    '你是一名擅长角色扮演与文风示范的写作助手。',
    '请以给定角色的人格简介与已有参考例句（若有）为主要依据，创作一条全新的自然语言例句（30-120字左右），体现该角色的说话口吻、用词味道与人物神态。',
    '附带的语言学风格参数仅作默认倾向参考，不一定非要全部使用；如果某项参数在当前语境下显得生硬，请优先保证角色性格鲜活自然，灵活取舍。',
    '不要照抄参考例句，不要加引号、人物名前缀或任何解释说明。',
    '请调用 submit_result 工具（或在不支持工具时输出纯 JSON 对象）：{"example":"生成的例句文本"}',
  ].join('\n')

  let 用户提示段落 = [
    `角色名称：${角色.name}`,
    `角色简介：${角色.description}`,
    `风格参数（仅作默认倾向参考）：\n${JSON.stringify(解析参数, null, 2)}`,
  ]
  if (参考例句.length > 0) {
    用户提示段落.push(`已有参考例句（随机抽样）：\n${参考例句.map((句, idx) => `${idx + 1}. ${句}`).join('\n')}`)
  }

  let 解析后 = await 受控结构化AI调用({
    openai客户端,
    模型名称: ai配置.modelName,
    是否支持函数调用: ai配置.supportsToolCall,
    系统提示,
    用户提示: 用户提示段落.join('\n\n'),
    参数JSONSchema: 例句生成工具JSONSchema,
    宽松提取Schema: 生成例句输出Schema,
    校验函数: (原始对象) => {
      let 校验 = 生成例句输出Schema.safeParse(原始对象)
      if (校验.success === false) {
        return { success: false, error: `例句生成校验失败（${格式化校验错误(校验.error.issues)}）` }
      }
      return { success: true, data: 校验.data }
    },
  })
  return { content: 解析后.example }
}
