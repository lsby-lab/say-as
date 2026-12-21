import { 模型主导写作运行器 } from '@lsby/writing-style-benchmark-ir-pipeline'
import { Kysely } from 'kysely'
import { 拼接例句参考任务, 构建IR理论参数集 } from '../../model/style/runtime/random-style'
import type { 可选风格参数V3, 角色例句 } from '../../model/style/style-role-contract'
import type { DB } from '../../types/db'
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

let 默认例句任务 =
  '请以该角色的身份，在日常情境下自然说出一句 30-100 字左右的话或吐槽，体现人物性格与口吻（只输出角色说的话，不要加引号、角色名前缀或解释）。'

/**
 * 通过 ir-pipeline 的「模型主导写作运行器」为已有角色或新建草稿生成一条真实遵循语言学约束的参考例句。
 */
export async function AI生成角色例句(
  数据库: Kysely<DB>,
  用户id: string,
  输入: {
    roleId?: string | undefined
    draft?: { name: string; description: string; styleParams: 可选风格参数V3 } | undefined
    task?: string | undefined
  },
): Promise<{ content: string; trajectory: string[]; elapsedMs: number }> {
  let ai配置 = await 读取AI模型配置(数据库, 用户id)
  if (ai配置 === null) {
    throw new Error('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
  }

  let 名称: string
  let 描述: string
  let 风格参数: 可选风格参数V3
  let 参考例句: string[] = []

  if (输入.roleId !== undefined) {
    let 角色 = await 数据库
      .selectFrom('style_role')
      .select(['name', 'description', 'style_params'])
      .where('id', '=', 输入.roleId)
      .where('user_id', '=', 用户id)
      .executeTakeFirst()
    if (角色 === undefined) {
      throw new Error('未找到对应的文风角色')
    }
    名称 = 角色.name
    描述 = 角色.description
    风格参数 = 解析风格参数JSON(角色.style_params)
    参考例句 = await 随机抽取角色例句(数据库, 用户id, 输入.roleId, 3)
  } else if (输入.draft !== undefined) {
    名称 = 输入.draft.name.trim()
    描述 = 输入.draft.description.trim()
    if (名称 === '' || 描述 === '') {
      throw new Error('请先填写或生成角色名称与简介')
    }
    风格参数 = 输入.draft.styleParams
  } else {
    throw new Error('缺少 roleId 或 draft 参数')
  }

  let 原始任务 = 输入.task !== undefined && 输入.task.trim() !== '' ? 输入.task.trim() : 默认例句任务
  let 最终任务 = 拼接例句参考任务(原始任务, 参考例句)
  console.info('[say-as][example-ai-generate] 开始运行工作台例句生成', {
    模式: 输入.roleId !== undefined ? '已有角色' : '新建草稿',
    角色名: 名称,
    模型: ai配置.modelName,
    baseUrl: ai配置.baseUrl,
    参考例句数: 参考例句.length,
    任务长度: 最终任务.length,
  })
  let 运行器 = new 模型主导写作运行器({ baseUrl: ai配置.baseUrl, apiKey: ai配置.apiKey, model: ai配置.modelName })
  try {
    let 结果 = await 运行器.运行({
      写作任务: 最终任务,
      题目类型: 'dialogue',
      人设: { 名称, 描述 },
      理论: 构建IR理论参数集(风格参数),
      成文排版: { 输出标题: false, 段落分隔符: '\n' },
    })
    console.info('[say-as][example-ai-generate] 工作台例句生成完成', {
      耗时ms: 结果.总耗时毫秒,
      步数: 结果.操作轨迹.length,
      操作轨迹: 结果.操作轨迹,
    })
    return { content: 结果.正文.trim(), trajectory: [...结果.操作轨迹], elapsedMs: 结果.总耗时毫秒 }
  } catch (错误) {
    console.error('[say-as][example-ai-generate] 工作台例句生成失败:', 错误)
    throw 错误
  }
}
