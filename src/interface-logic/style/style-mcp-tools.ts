import {
  IR写作会话,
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
  type 会话推进结果,
} from '@lsby/writing-style-benchmark-ir-pipeline'
import { Kysely } from 'kysely'
import * as z from 'zod-mcp'
import { 全局资源 } from '../../global/global'
import { 合并风格参数, 构建完整IR风格参数, 生成随机风格参数 } from '../../model/style/runtime/random-style'
import type { DB } from '../../types/db'
import { 随机抽取角色例句 } from './style-example-logic'
import { 尝试执行动态MCP工具, 获得动态MCP工具定义列表 } from './style-mcp-dynamic-tools'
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
    风格例句: z.array(z.string().trim().min(1)).optional().describe('可选：表层渲染参考例句'),
  })
  .strict()

let 无参数模式 = z.object({}).strict()

let 创建角色参数模式 = z
  .object({
    name: z.string().trim().min(1).describe('角色名称'),
    description: z.string().trim().min(1).describe('由你根据风格参数归纳的角色整体心理姿态与文风描述'),
    style: MCP可选风格参数模式.describe('该角色对应的各语言学与语用学风格参数'),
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

let 启动IR参数模式 = z
  .object({
    task: z.string().trim().min(1).describe('用户的完整写作任务描述（含题材、要求与字数等）'),
    role_name: z.string().trim().min(1).describe('必选：已保存的文风角色名称，支持模糊匹配'),
    listener: z.string().trim().min(1).describe('必选：当前对话的听话人或目标受众名称（由你结合任务与场景动态决定）'),
    listener_description: z
      .string()
      .trim()
      .min(1)
      .describe('必选：当前听话人的身份、关系或交互姿态描述（由你结合任务与场景动态决定）'),
    output_title: z.boolean().describe('必选：是否在最终成文中输出标题（例如文章通常为 true，日常回复通常为 false）'),
    paragraph_separator: z.string().describe('必选：段落之间的拼接分隔符（例如 "\\n\\n" 或 "\\n"）'),
    style: MCP可选风格参数模式.optional().describe(
      '可选：用于覆盖角色默认参数或补全角色中留空（悬而未决）的理论参数。角色中填入的参数仅作为默认值，允许并强烈建议根据角色简介与本次实际对话场景（如对上级/对下属）通过此字段临场覆盖；对于角色中留空未填的参数，也请在此结合场景主动决定！',
    ),
  })
  .strict()

let 提交IR参数模式 = z
  .object({
    sessionId: z.string().trim().min(1).describe('ir_start 返回的 sessionId'),
    payload: z.unknown().describe('严格符合上一步返回的 jsonSchema 的 JSON 对象'),
  })
  .strict()

let 会话过期毫秒 = 2 * 60 * 60 * 1000
let 活跃会话表 = new Map<string, { 用户id: string; 会话: IR写作会话; 最后活跃时间: number }>()

async function 清理过期会话(数据库: Kysely<DB>): Promise<void> {
  let 当前毫秒 = Date.now()
  for (let [会话id, 记录] of 活跃会话表.entries()) {
    if (当前毫秒 - 记录.最后活跃时间 > 会话过期毫秒) {
      活跃会话表.delete(会话id)
    }
  }
  let 过期时间 = new Date(当前毫秒 - 会话过期毫秒).toISOString()
  await 数据库.deleteFrom('ir_writing_session').where('updated_at', '<', 过期时间).execute()
}

async function 保存会话快照(数据库: Kysely<DB>, 用户id: string, 会话: IR写作会话): Promise<void> {
  let 现在 = new Date().toISOString()
  let 快照文本 = JSON.stringify(会话.导出快照())
  let 已有 = await 数据库.selectFrom('ir_writing_session').select('id').where('id', '=', 会话.会话id).executeTakeFirst()
  if (已有 === undefined) {
    await 数据库
      .insertInto('ir_writing_session')
      .values({ id: 会话.会话id, user_id: 用户id, snapshot: 快照文本, created_at: 现在, updated_at: 现在 })
      .execute()
  } else {
    await 数据库
      .updateTable('ir_writing_session')
      .set({ snapshot: 快照文本, updated_at: 现在 })
      .where('id', '=', 会话.会话id)
      .where('user_id', '=', 用户id)
      .execute()
  }
  活跃会话表.set(会话.会话id, { 用户id, 会话, 最后活跃时间: Date.now() })
}

async function 加载或恢复会话(数据库: Kysely<DB>, 用户id: string, 会话id: string): Promise<IR写作会话 | null> {
  let 内存记录 = 活跃会话表.get(会话id)
  if (内存记录 !== undefined && 内存记录.用户id === 用户id) {
    内存记录.最后活跃时间 = Date.now()
    return 内存记录.会话
  }
  let 行 = await 数据库
    .selectFrom('ir_writing_session')
    .select('snapshot')
    .where('id', '=', 会话id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) return null
  let 恢复会话 = await IR写作会话.从快照恢复(JSON.parse(行.snapshot))
  活跃会话表.set(会话id, { 用户id, 会话: 恢复会话, 最后活跃时间: Date.now() })
  return 恢复会话
}

function 转换JSONSchema(模式: z.ZodTypeAny): Record<string, unknown> {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return 副本
}

function 格式化IR推进结果(结果: 会话推进结果): 文风MCP工具结果 {
  if (结果.状态 === '等待输入') {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            status: 'awaiting_input',
            sessionId: 结果.会话id,
            step: 结果.说明书.步骤,
            instruction: '请严格按 systemPrompt、userPrompt 与 jsonSchema 推理生成结果对象，然后调用 ir_submit 提交。',
            systemPrompt: 结果.说明书.系统提示,
            userPrompt: 结果.说明书.用户提示,
            jsonSchema: 结果.说明书.jsonSchema,
          }),
        },
      ],
    }
  }
  if (结果.状态 === '校验失败') {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            status: 'validation_error',
            sessionId: 结果.会话id,
            error: 结果.错误信息,
            instruction: '上一步提交未通过校验，请根据 error 中的具体原因修复 JSON 后重新调用 ir_submit 提交。',
            step: 结果.说明书.步骤,
            systemPrompt: 结果.说明书.系统提示,
            userPrompt: 结果.说明书.用户提示,
            jsonSchema: 结果.说明书.jsonSchema,
          }),
        },
      ],
    }
  }
  return {
    content: [{ type: 'text', text: JSON.stringify({ status: 'completed', sessionId: 结果.会话id, text: 结果.正文 }) }],
  }
}

export function 获得文风MCP工具定义列表(): 文风MCP工具定义[] {
  return [
    {
      name: 'list_style_roles',
      description: '列出当前所有可用的文风角色及其 AI 描述与风格参数配置。',
      inputSchema: 转换JSONSchema(无参数模式),
    },
    {
      name: 'random_style_params',
      description:
        '随机抽取一套完整的语言学与语用学风格参数模板（不含角色名与人格描述）。适合在用户想“随机捏一个新角色”时先调用此工具获取随机参数，再由你结合参数推导出角色名称和描述后调用 create_style_role 保存。',
      inputSchema: 转换JSONSchema(无参数模式),
    },
    {
      name: 'create_style_role',
      description: '创建并保存一个新的文风角色。需由你填写角色名称、总结好的描述以及各语言学风格参数。',
      inputSchema: 转换JSONSchema(创建角色参数模式),
    },
    {
      name: 'update_style_role',
      description: '更新已有文风角色的名称、描述或风格参数。',
      inputSchema: 转换JSONSchema(更新角色参数模式),
    },
    { name: 'delete_style_role', description: '删除指定的文风角色。', inputSchema: 转换JSONSchema(删除角色参数模式) },
    {
      name: 'ir_start',
      description:
        '启动受控写作会话（工作流：调用 ir_start -> 按返回的说明书与 jsonSchema 推理并反复调用 ir_submit 提交 -> 直到 status 为 completed 输出 text）。必须通过 role_name 指定角色，并由你结合当前任务与交互对象决定 listener、listener_description、output_title 与 paragraph_separator。注意：角色预设的理论参数仅作默认值，允许且强烈建议根据角色简介与实际发生对话的场景通过 style 进行临场覆盖；若角色存在留空未填的参数，请结合场景在 style 中主动决定！',
      inputSchema: 转换JSONSchema(启动IR参数模式),
    },
    {
      name: 'ir_submit',
      description: '提交当前步骤的 JSON 推理结果并推进受控写作会话，直至 status 为 completed。',
      inputSchema: 转换JSONSchema(提交IR参数模式),
    },
    ...获得动态MCP工具定义列表(),
  ]
}

export async function 执行文风MCP工具(
  用户id: string,
  工具名: string,
  原始参数: Record<string, unknown>,
): Promise<文风MCP工具结果> {
  let 数据库 = 全局资源.获得数据库().获得句柄()

  try {
    await 清理过期会话(数据库)
    let 动态结果 = await 尝试执行动态MCP工具(数据库, 用户id, 工具名, 原始参数)
    if (动态结果 !== null) return 动态结果

    if (工具名 === 'list_style_roles') {
      无参数模式.parse(原始参数)
      let 角色列表 = await 列出文风角色(数据库, 用户id)
      if (角色列表.length === 0) {
        return {
          content: [
            {
              type: 'text',
              text: '当前没有任何文风角色。你可以调用 random_style_params 随机抽一套参数，或直接设计参数并调用 create_style_role 创建角色，也可以直接用 ir_start 的 style 参数写作。',
            },
          ],
        }
      }
      let 行 = 角色列表.map(
        (角色) => `- ${角色.name}：${角色.description}（默认参数：${JSON.stringify(角色.styleParams)}）`,
      )
      return {
        content: [
          {
            type: 'text',
            text: `当前可用文风角色（注意：以下理论参数仅作为默认值，调用 ir_start 时允许且推荐根据角色简介和实际对话场景通过 style 临场覆盖；角色中留空未填的参数请结合场景主动补齐决定）：\n${行.join('\n')}`,
          },
        ],
      }
    }

    if (工具名 === 'random_style_params') {
      无参数模式.parse(原始参数)
      let 候选参数 = 生成随机风格参数()
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              style: 候选参数,
              instruction:
                '请根据以上随机抽取的语言学参数，为这个角色构思一个贴合的角色名与 30-80 字人格风格描述，然后调用 create_style_role 保存（或先展示给用户确认）。',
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

    if (工具名 === 'ir_start') {
      await 清理过期会话(数据库)
      let 参数 = 启动IR参数模式.parse(原始参数)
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

      let 抽样例句 = await 随机抽取角色例句(数据库, 用户id, 角色.id, 1)
      let 合并参数 = 参数.style !== undefined ? 合并风格参数(角色.styleParams, 参数.style) : 角色.styleParams
      let 风格例句列表 = 参数.style?.风格例句 ?? (抽样例句.length > 0 ? 抽样例句 : undefined)

      let 完整风格 = 构建完整IR风格参数({
        角色名称: 角色.name,
        心理与姿态描述: 角色.description,
        听话人: 参数.listener,
        听话人描述: 参数.listener_description,
        输出标题: 参数.output_title,
        段落分隔符: 参数.paragraph_separator,
        参数: 合并参数,
        风格例句: 风格例句列表,
      })
      let { 会话, 结果 } = await IR写作会话.启动({
        写作任务: 参数.task,
        风格: 完整风格,
        题目: {
          kind: 完整风格.理论.语域.语式媒介 === '即时对话' || 参数.task.includes('对话') ? 'dialogue' : 'article',
        },
      })
      await 保存会话快照(数据库, 用户id, 会话)
      return 格式化IR推进结果(结果)
    }

    if (工具名 === 'ir_submit') {
      await 清理过期会话(数据库)
      let 参数 = 提交IR参数模式.parse(原始参数)
      let 会话 = await 加载或恢复会话(数据库, 用户id, 参数.sessionId)
      if (会话 === null) {
        return { content: [{ type: 'text', text: `未找到或已过期会话：${参数.sessionId}` }], isError: true }
      }
      let 结果 = await 会话.提交当前步骤(参数.payload)
      if (结果.状态 === '已完成' || 结果.状态 === '等待输入') {
        await 保存会话快照(数据库, 用户id, 会话)
      }
      return 格式化IR推进结果(结果)
    }

    return { content: [{ type: 'text', text: `未知的 MCP 工具：${工具名}` }], isError: true }
  } catch (错误) {
    let 消息 = 错误 instanceof Error ? 错误.message : String(错误)
    return { content: [{ type: 'text', text: `执行失败：${消息}` }], isError: true }
  }
}
