import { 模型主导写作运行器, type 题目类型 } from '@lsby/writing-style-benchmark-ir-pipeline'
import { Kysely } from 'kysely'
import { 合并风格参数, 拼接例句参考任务, 构建IR理论参数集 } from '../../model/style/runtime/random-style'
import type { 可选风格参数V3 } from '../../model/style/style-role-contract'
import type { DB } from '../../types/db'
import { 随机抽取角色例句 } from './style-example-logic'
import { 获取文风角色详情, 读取AI模型配置 } from './style-role-logic'

/**
 * 在应用端内直接用用户配置的模型运行 ir-pipeline 0.7.0 的「模型主导写作运行器」。
 */
export async function 执行AI主导写作(
  数据库: Kysely<DB>,
  用户id: string,
  输入: {
    roleId: string
    task: string
    kind: 题目类型
    outputTitle: boolean
    paragraphSeparator: string
    overrideStyleParams?: 可选风格参数V3 | undefined
  },
): Promise<{
  text: string
  writingNote: string
  trajectory: string[]
  effectiveConstraints: Record<string, Record<string, unknown>>
  elapsedMs: number
}> {
  let ai配置 = await 读取AI模型配置(数据库, 用户id)
  if (ai配置 === null) {
    throw new Error('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
  }

  let 详情 = await 获取文风角色详情(数据库, 用户id, 输入.roleId)
  if (详情 === null) {
    throw new Error('未找到对应的文风角色')
  }

  let 抽样例句 = await 随机抽取角色例句(数据库, 用户id, 详情.角色.id, 3)

  let 合并参数 =
    输入.overrideStyleParams !== undefined
      ? 合并风格参数(详情.角色.styleParams, 输入.overrideStyleParams)
      : 详情.角色.styleParams

  let 运行器 = new 模型主导写作运行器({ baseUrl: ai配置.baseUrl, apiKey: ai配置.apiKey, model: ai配置.modelName })
  let 结果 = await 运行器.运行({
    写作任务: 拼接例句参考任务(输入.task, 抽样例句),
    题目类型: 输入.kind,
    人设: { 名称: 详情.角色.name, 描述: 详情.角色.description },
    理论: 构建IR理论参数集(合并参数),
    成文排版: { 输出标题: 输入.outputTitle, 段落分隔符: 输入.paragraphSeparator },
  })

  return {
    text: 结果.正文,
    writingNote: 结果.写作说明,
    trajectory: [...结果.操作轨迹],
    effectiveConstraints: 结果.有效理论约束,
    elapsedMs: 结果.总耗时毫秒,
  }
}
