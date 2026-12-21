import {
  信息结构理论参数Schema,
  信息裁剪理论参数Schema,
  修辞扩展理论参数Schema,
  内容理论参数Schema,
  写作IR工作台,
  提取有效理论约束,
  礼貌理论参数Schema,
  言语行为理论参数Schema,
  评价理论参数Schema,
  词汇映射理论参数Schema,
  话语理论参数Schema,
  语域理论参数Schema,
  韵律封装理论参数Schema,
} from '@lsby/writing-style-benchmark-ir-pipeline'
import { z } from 'zod'
import { 全局资源 } from '../../global/global'
import {
  合并风格参数,
  拼接例句参考任务,
  构建IR理论参数集,
  生成随机风格参数,
} from '../../model/style/runtime/random-style'
import { 随机抽取角色例句 } from './style-example-logic'
import { 列出文风角色, 创建文风角色, 删除文风角色, 按角色名查找文风角色, 更新文风角色 } from './style-role-logic'

export type 文风MCP工具结果 = { content: { type: 'text'; text: string }[]; isError?: boolean }

export type 文风MCP工具定义 = { name: string; description: string; inputSchema: Record<string, unknown> }

let MCP可选风格参数模式 = z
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
  .strict()

let 无参数模式 = z.object({}).strict()

let 随机风格参数模式 = z
  .object({
    certainty: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe('确定度（0 ~ 1，默认 0.5）：越大保留的固有参数越多，越小留白越多、由写作模型自由发挥'),
  })
  .strict()

let 创建角色参数模式 = z
  .object({
    name: z.string().trim().min(1).describe('角色名称'),
    description: z.string().trim().min(1).describe('由你根据风格参数归纳的角色整体心理姿态与文风描述'),
    style: MCP可选风格参数模式.describe(
      '该角色对应的各语言学与语用学风格参数（无需填满，留空表示交由写作模型临场决定）',
    ),
    examples: z.array(z.string().trim().min(1)).optional().describe('可选：角色说话预览例句列表'),
  })
  .strict()

let 更新角色参数模式 = z
  .object({
    role_name: z.string().trim().min(1).describe('要修改的现有角色名称，支持模糊匹配'),
    new_name: z.string().trim().min(1).optional().describe('可选：新的角色名称'),
    description: z.string().trim().min(1).optional().describe('可选：更新后的角色描述'),
    style: MCP可选风格参数模式.optional().describe('可选：更新后的风格参数（全量替换 style 字段）'),
  })
  .strict()

let 删除角色参数模式 = z
  .object({ role_name: z.string().trim().min(1).describe('要删除的角色名称，支持模糊匹配') })
  .strict()

let 创建写作会话参数模式 = z
  .object({
    task: z.string().trim().min(1).describe('用户的完整写作任务描述（含题材、要求与字数等）'),
    kind: z
      .enum(['article', 'rewrite', 'dialogue'])
      .describe('任务类型（article=写作，rewrite=改写/重写/转写，dialogue=对话回复）'),
    role_name: z.string().trim().min(1).describe('必选：已保存的文风角色名称，支持模糊匹配'),
    output_title: z.boolean().optional().default(true).describe('可选：是否在最终成文中输出标题，默认 true'),
    paragraph_separator: z.string().optional().default('\n\n').describe('可选：段落拼接分隔符，默认 "\\n\\n"'),
    style: MCP可选风格参数模式.optional().describe(
      '可选：用于临场覆盖角色默认参数或补充约束；未指定且角色中也留空的参数将置为 null，由你在工作台中自由决定',
    ),
  })
  .strict()

let 会话过期毫秒 = 60 * 60 * 1000
let 活跃工作台表 = new Map<string, { 用户id: string; 工作台: 写作IR工作台; 最后活跃时间: number }>()

function 清理过期工作台(): void {
  let 当前毫秒 = Date.now()
  for (let [会话id, 记录] of 活跃工作台表.entries()) {
    if (当前毫秒 - 记录.最后活跃时间 > 会话过期毫秒) {
      活跃工作台表.delete(会话id)
    }
  }
}

function 转换JSONSchema(模式: z.ZodTypeAny): Record<string, unknown> {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return 副本
}

function 构造工作台模板工具列表(): ReturnType<写作IR工作台['列出工具']> {
  return new 写作IR工作台({
    写作任务: '模板',
    题目类型: 'article',
    人设: { 名称: '模板', 描述: '模板' },
    理论: 构建IR理论参数集({}),
  }).列出工具()
}

function 注入会话IdSchema(原始Schema: Record<string, unknown>): Record<string, unknown> {
  let 副本 = structuredClone(原始Schema)
  let 属性表 =
    typeof 副本['properties'] === 'object' && 副本['properties'] !== null && !Array.isArray(副本['properties'])
      ? (副本['properties'] as Record<string, unknown>)
      : {}
  属性表['sessionId'] = { type: 'string', minLength: 1, description: 'create_writing_session 返回的 sessionId' }
  副本['properties'] = 属性表

  let 必填列表 = Array.isArray(副本['required']) ? [...(副本['required'] as string[])] : []
  if (必填列表.includes('sessionId') === false) {
    必填列表.push('sessionId')
  }
  副本['required'] = 必填列表
  return 副本
}

let 工作台工具名称集合 = new Set(构造工作台模板工具列表().map((项) => 项.名称))

export function 获得文风MCP工具定义列表(): 文风MCP工具定义[] {
  let 角色工具列表: 文风MCP工具定义[] = [
    {
      name: 'list_style_roles',
      description: '列出当前所有可用的文风角色及其 AI 描述与默认风格参数配置。',
      inputSchema: 转换JSONSchema(无参数模式),
    },
    {
      name: 'random_style_params',
      description:
        '按指定「确定度」（0~1）随机抽取一套风格参数模板（不含角色名与人格描述）。确定度越大锁定的参数越多，越小留白越多。',
      inputSchema: 转换JSONSchema(随机风格参数模式),
    },
    {
      name: 'create_style_role',
      description: '创建并保存一个新的文风角色。需由你填写角色名称、总结好的描述、风格参数及可选预览例句。',
      inputSchema: 转换JSONSchema(创建角色参数模式),
    },
    {
      name: 'update_style_role',
      description: '更新已有文风角色的名称、描述或风格参数。',
      inputSchema: 转换JSONSchema(更新角色参数模式),
    },
    { name: 'delete_style_role', description: '删除指定的文风角色。', inputSchema: 转换JSONSchema(删除角色参数模式) },
    {
      name: 'create_writing_session',
      description:
        '基于指定文风角色创建纯自然语言驱动的写作工作台会话并返回 sessionId。先调用 set_content 与 plan_discourse 建立最简可渲染 IR，再自由选择任意可选理论工具（apply_register / apply_politeness / apply_speech_act / apply_appraisal / apply_trimming / apply_expansion / apply_information_structure / apply_lexical_mapping / apply_prosody）增量优化，最后调用 compile_render_manifest 与 submit_article 交付正文。',
      inputSchema: 转换JSONSchema(创建写作会话参数模式),
    },
  ]

  let 工作台工具列表: 文风MCP工具定义[] = 构造工作台模板工具列表().map((工具) => ({
    name: 工具.名称,
    description: 工具.描述,
    inputSchema: 注入会话IdSchema(工具.输入JsonSchema),
  }))

  return [...角色工具列表, ...工作台工具列表]
}

export async function 执行文风MCP工具(
  用户id: string,
  工具名: string,
  原始参数: Record<string, unknown>,
): Promise<文风MCP工具结果> {
  let 数据库 = 全局资源.获得数据库().获得句柄()

  try {
    清理过期工作台()

    if (工具名 === 'list_style_roles') {
      无参数模式.parse(原始参数)
      let 角色列表 = await 列出文风角色(数据库, 用户id)
      if (角色列表.length === 0) {
        return {
          content: [
            {
              type: 'text',
              text: '当前没有任何文风角色。你可以调用 random_style_params 随机抽一套参数，或直接设计参数并调用 create_style_role 创建角色。',
            },
          ],
        }
      }
      let 行 = 角色列表.map(
        (角色) => `- ${角色.name}：${角色.description}（预设参数：${JSON.stringify(角色.styleParams)}）`,
      )
      return {
        content: [
          {
            type: 'text',
            text: `当前可用文风角色（角色中未填的参数在写作会话中将设为 null，由你结合任务与场景自主决定）：\n${行.join('\n')}`,
          },
        ],
      }
    }

    if (工具名 === 'random_style_params') {
      let 参数 = 随机风格参数模式.parse(原始参数)
      let 候选参数 = 生成随机风格参数(参数.certainty ?? 0.5)
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              style: 候选参数,
              instruction:
                '请根据以上随机抽取的语言学参数，为这个角色构思一个贴合的角色名、30-80 字人格风格描述与 1-2 句说话预览例句，然后调用 create_style_role 保存（或先展示给用户确认）。',
            }),
          },
        ],
      }
    }

    if (工具名 === 'create_style_role') {
      let 参数 = 创建角色参数模式.parse(原始参数)
      let 创建结果 = await 创建文风角色(数据库, 用户id, {
        name: 参数.name,
        description: 参数.description,
        styleParams: 参数.style,
        examples: 参数.examples,
      })
      return {
        content: [{ type: 'text', text: JSON.stringify({ id: 创建结果.id, name: 参数.name, status: 'created' }) }],
      }
    }

    if (工具名 === 'update_style_role') {
      let 参数 = 更新角色参数模式.parse(原始参数)
      let 角色 = await 按角色名查找文风角色(数据库, 用户id, 参数.role_name)
      if (角色 === null) {
        return { content: [{ type: 'text', text: `未找到角色「${参数.role_name}」` }], isError: true }
      }
      await 更新文风角色(数据库, 用户id, {
        id: 角色.id,
        ...(参数.new_name !== undefined ? { name: 参数.new_name } : {}),
        ...(参数.description !== undefined ? { description: 参数.description } : {}),
        ...(参数.style !== undefined ? { styleParams: 参数.style } : {}),
      })
      return {
        content: [
          { type: 'text', text: JSON.stringify({ id: 角色.id, name: 参数.new_name ?? 角色.name, status: 'updated' }) },
        ],
      }
    }

    if (工具名 === 'delete_style_role') {
      let 参数 = 删除角色参数模式.parse(原始参数)
      let 角色 = await 按角色名查找文风角色(数据库, 用户id, 参数.role_name)
      if (角色 === null) {
        return { content: [{ type: 'text', text: `未找到角色「${参数.role_name}」` }], isError: true }
      }
      await 删除文风角色(数据库, 用户id, 角色.id)
      return { content: [{ type: 'text', text: JSON.stringify({ id: 角色.id, name: 角色.name, status: 'deleted' }) }] }
    }

    if (工具名 === 'create_writing_session') {
      let 参数 = 创建写作会话参数模式.parse(原始参数)
      let 角色 = await 按角色名查找文风角色(数据库, 用户id, 参数.role_name)
      if (角色 === null) {
        let 全部 = await 列出文风角色(数据库, 用户id)
        let 可用 = 全部.map((r) => r.name)
        let 提示 =
          可用.length > 0
            ? `未找到角色「${参数.role_name}」。当前可用角色有：${可用.join('、')}`
            : `未找到角色「${参数.role_name}」，且当前还没有创建任何角色。`
        return { content: [{ type: 'text', text: 提示 }], isError: true }
      }

      let 抽样例句 = await 随机抽取角色例句(数据库, 用户id, 角色.id, 3)
      let 合并参数 = 参数.style !== undefined ? 合并风格参数(角色.styleParams, 参数.style) : 角色.styleParams
      let 理论约束 = 构建IR理论参数集(合并参数)
      let 写作任务 = 拼接例句参考任务(参数.task, 抽样例句)

      let sessionId = globalThis.crypto.randomUUID()
      let 工作台 = new 写作IR工作台({
        写作任务,
        题目类型: 参数.kind,
        人设: { 名称: 角色.name, 描述: 角色.description },
        理论: 理论约束,
        成文排版: { 输出标题: 参数.output_title, 段落分隔符: 参数.paragraph_separator },
      })
      活跃工作台表.set(sessionId, { 用户id, 工作台, 最后活跃时间: Date.now() })

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              sessionId,
              role: { name: 角色.name, description: 角色.description },
              sampledExamplesCount: 抽样例句.length,
              当前IR状态: 工作台.获得IR就绪状态(),
              有效理论约束: 提取有效理论约束(理论约束),
              instruction:
                '写作会话已创建。请先调用 set_content 与 plan_discourse 构建最简可渲染 IR，随后自由选择需要的理论工具增量优化（严格遵守有效理论约束，未约束维度由你自主决定），满意后调用 compile_render_manifest 与 submit_article 交付。',
            }),
          },
        ],
      }
    }

    if (工作台工具名称集合.has(工具名)) {
      let 原始会话id = 原始参数['sessionId']
      if (typeof 原始会话id !== 'string' || 原始会话id.trim() === '') {
        return { content: [{ type: 'text', text: '缺少有效的 sessionId 参数' }], isError: true }
      }
      let 会话记录 = 活跃工作台表.get(原始会话id)
      if (会话记录 === undefined || 会话记录.用户id !== 用户id) {
        return { content: [{ type: 'text', text: `未找到或已过期会话：${原始会话id}` }], isError: true }
      }
      会话记录.最后活跃时间 = Date.now()

      let 工具参数 = { ...原始参数 }
      delete 工具参数['sessionId']

      let 实际工具 = 会话记录.工作台.列出工具().find((项) => 项.名称 === 工具名)
      if (实际工具 === undefined) {
        return { content: [{ type: 'text', text: `未找到工作台工具：${工具名}` }], isError: true }
      }
      let 输出 = 实际工具.执行(工具参数)
      return { content: [{ type: 'text', text: JSON.stringify(输出) }] }
    }

    return { content: [{ type: 'text', text: `未知的 MCP 工具：${工具名}` }], isError: true }
  } catch (错误) {
    let 消息 = 错误 instanceof Error ? 错误.message : String(错误)
    return { content: [{ type: 'text', text: `执行失败：${消息}` }], isError: true }
  }
}
