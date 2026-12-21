import {
  信息结构理论参数Schema,
  信息裁剪理论参数Schema,
  修辞扩展理论参数Schema,
  内容理论参数Schema,
  礼貌理论参数Schema,
  言语行为理论参数Schema,
  评价理论参数Schema,
  词汇映射理论参数Schema,
  话语理论参数Schema,
  语域理论参数Schema,
  韵律封装理论参数Schema,
} from '@lsby/writing-style-benchmark-ir-pipeline'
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
import { 可选风格参数V3Schema, type 可选风格参数V3 } from '../../model/style/style-role-contract'
import type { DB } from '../../types/db'
import { 受控结构化AI调用, 格式化校验错误 } from './style-ai-call-helper'
import { 读取AI模型配置, 读取角色生成提示词 } from './style-role-logic'

let 生成描述输出Schema = z
  .object({
    suggestedName: z.string().trim().min(1),
    description: z.string().trim().min(1),
    previewExamples: z.array(z.string().trim().min(1)).optional(),
  })
  .strict()

let 宽松角色生成输出Schema = z.object({
  suggestedName: z.string().trim().min(1),
  description: z.string().trim().min(1),
  styleParams: z.record(z.string(), z.unknown()),
  previewExamples: z.array(z.string().trim().min(1)).optional(),
})

let 角色生成工具JSONSchema = ((): Record<string, unknown> => {
  let 副本: Record<string, unknown> = {
    ...z.toJSONSchema(
      z
        .object({
          suggestedName: z.string().trim().min(1).describe('2-6字现代白话风格标签或外号'),
          description: z.string().trim().min(1).describe('30-80字大白话性格与说话习惯描述'),
          previewExamples: z
            .array(z.string().trim().min(1))
            .min(1)
            .max(2)
            .describe('1-2句最能体现该角色说话口吻与节奏的预览例句'),
          styleParams: z
            .object({
              语域: 语域理论参数Schema.partial().optional(),
              内容: 内容理论参数Schema.partial().optional(),
              话语: 话语理论参数Schema.partial().optional(),
              礼貌: 礼貌理论参数Schema.partial().optional(),
              行为: 言语行为理论参数Schema.partial().optional(),
              评价: 评价理论参数Schema.partial().optional(),
              裁剪: 信息裁剪理论参数Schema.partial().optional(),
              扩展: 修辞扩展理论参数Schema.partial().optional(),
              结构: 信息结构理论参数Schema.partial().optional(),
              词汇: 词汇映射理论参数Schema.partial().optional(),
              韵律: 韵律封装理论参数Schema.partial().optional(),
            })
            .strict(),
        })
        .strict(),
    ),
  }
  delete 副本['$schema']
  return 副本
})()

let 描述生成工具JSONSchema = ((): Record<string, unknown> => {
  let 副本: Record<string, unknown> = {
    ...z.toJSONSchema(
      z
        .object({
          suggestedName: z.string().trim().min(1).describe('2-6字现代白话风格标签或外号'),
          description: z.string().trim().min(1).describe('30-80字大白话性格与说话习惯描述'),
          previewExamples: z
            .array(z.string().trim().min(1))
            .min(1)
            .max(2)
            .describe('1-2句最能体现该角色说话口吻与节奏的预览例句'),
        })
        .strict(),
    ),
  }
  delete 副本['$schema']
  return 副本
})()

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
 * 使用 @lsby/ai-call 根据随机抽取（含 AI 一致性分析微调）、灵感描述或当前传入的风格参数，调用用户配置的 AI 生成角色配置、名称、简介与预览例句。
 */
export async function 生成随机或AI角色描述(
  数据库: Kysely<DB>,
  用户id: string,
  输入: {
    randomize: boolean
    inspiration?: string | undefined
    styleParams?: 可选风格参数V3 | undefined
    certainty?: number | undefined
  },
): Promise<{ styleParams: 可选风格参数V3; suggestedName: string; description: string; previewExamples: string[] }> {
  let ai配置 = await 读取AI模型配置(数据库, 用户id)
  if (ai配置 === null) {
    throw new Error('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
  }

  let 确定度 = Math.max(0, Math.min(1, 输入.certainty ?? 0.5))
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
    let 确定度说明 =
      确定度 <= 0.3
        ? `当前「确定度」较低（${String(Math.round(确定度 * 100))}%）：请只锁定 1~4 个最核心的辨识度参数，其余参数全部省略留空，让后续写作模型能根据不同场景千人千面地发挥。`
        : 确定度 >= 0.75
          ? `当前「确定度」较高（${String(Math.round(确定度 * 100))}%）：请尽量把各维度的说话习惯和语言学约束定死，形成高度稳定、鲜明的固定文风（仅对明显随对象剧烈变化的参数按需留空）。`
          : `当前「确定度」中等（${String(Math.round(确定度 * 100))}%）：请锁定核心风格参数，把适合随对话场景变化的参数省略留空。`

    let 参数字典说明 = [
      'styleParams 可选字段与合法枚举值如下（严禁编造字典之外的枚举值）：',
      `- ${确定度说明}`,
      '- 未锁定的普通字段请直接省略不要写（不要对普通字段填 null，只有 内容.闲笔数量区间 可填 null）。',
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
        '请根据该灵感和上述确定度要求构思一套自洽的 styleParams、现代白话的风格标签名、白话简介，并写出 1~2 句最有代表性的说话预览例句（previewExamples）。',
      )
    } else {
      原始随机参数 = 生成随机风格参数(确定度)
      用户提示段落.push(
        `原始随机风格参数（已按确定度 ${String(Math.round(确定度 * 100))}% 稀疏抽样）：\n${JSON.stringify(原始随机参数, null, 2)}`,
      )
      用户提示段落.push(
        '请先对这组随机参数做一致性分析：如果发现明显自相矛盾或难以成立的组合，请在 styleParams 中微调冲突字段（尽量保留原本的反差趣味，并维持相近的稀疏度）；然后基于最终参数生成现代白话的风格标签名、白话简介，以及 1~2 句说话预览例句（previewExamples）。',
      )
    }
    if (避重说明 !== '') 用户提示段落.push(避重说明)

    let 系统提示 = [
      基础提示,
      参数字典说明,
      '请调用 submit_result 工具（或在不支持工具时输出纯 JSON 对象）提交结果：',
      '{"suggestedName":"2-6字现代白话风格标签或外号","description":"30-80字大白话性格与说话习惯描述","previewExamples":["例句1"],"styleParams":{...}}',
    ].join('\n')

    let 结果 = await 受控结构化AI调用({
      openai客户端,
      模型名称: ai配置.modelName,
      是否支持函数调用: ai配置.supportsToolCall,
      系统提示,
      用户提示: 用户提示段落.join('\n\n'),
      参数JSONSchema: 角色生成工具JSONSchema,
      宽松提取Schema: 宽松角色生成输出Schema,
      校验函数: (原始对象) => {
        let 外层 = 宽松角色生成输出Schema.safeParse(原始对象)
        if (外层.success === false) {
          return { success: false, error: `外层字段校验失败（${格式化校验错误(外层.error.issues)}）` }
        }
        let 清理后参数 = 清理AI生成的风格参数(外层.data.styleParams)
        let 参数校验 = 可选风格参数V3Schema.safeParse(清理后参数)
        if (参数校验.success === false) {
          return { success: false, error: `风格参数校验失败（${格式化校验错误(参数校验.error.issues)}）` }
        }
        return {
          success: true,
          data: {
            suggestedName: 外层.data.suggestedName,
            description: 外层.data.description,
            styleParams: 参数校验.data,
            previewExamples: 外层.data.previewExamples ?? [],
          },
        }
      },
    })
    let 合并前 = 原始随机参数 !== undefined ? 合并风格参数(原始随机参数, 结果.styleParams) : 结果.styleParams
    let 最终参数 = 修正生成后参数(合并前, 结果.styleParams)
    return {
      styleParams: 最终参数,
      suggestedName: 结果.suggestedName,
      description: 结果.description,
      previewExamples: 结果.previewExamples,
    }
  }

  let 目标参数 = 规范化可选风格参数(可选风格参数V3Schema.parse(输入.styleParams ?? {}))
  let 系统提示 = [
    基础提示,
    '请调用 submit_result 工具（或在不支持工具时输出纯 JSON 对象）提交：{"suggestedName":"2-6字现代白话风格标签或外号","description":"30-80字大白话性格与说话习惯描述","previewExamples":["例句1"]}。',
  ].join('\n')
  let 用户提示段落 = [`风格参数：\n${JSON.stringify(目标参数, null, 2)}`]
  if (避重说明 !== '') 用户提示段落.push(避重说明)

  let 解析后 = await 受控结构化AI调用({
    openai客户端,
    模型名称: ai配置.modelName,
    是否支持函数调用: ai配置.supportsToolCall,
    系统提示,
    用户提示: 用户提示段落.join('\n\n'),
    参数JSONSchema: 描述生成工具JSONSchema,
    宽松提取Schema: 生成描述输出Schema,
    校验函数: (原始对象) => {
      let 校验 = 生成描述输出Schema.safeParse(原始对象)
      if (校验.success === false) {
        return { success: false, error: `角色名称与简介校验失败（${格式化校验错误(校验.error.issues)}）` }
      }
      return { success: true, data: 校验.data }
    },
  })

  return {
    styleParams: 目标参数,
    suggestedName: 解析后.suggestedName,
    description: 解析后.description,
    previewExamples: 解析后.previewExamples ?? [],
  }
}
