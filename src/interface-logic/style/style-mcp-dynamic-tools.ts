import {
  IR写作会话快照Schema,
  启动单步理论调用,
  启动独立渲染,
  查询理论目录,
  还原IR状态,
  type IR写作会话快照,
  type 单步理论提交结果,
  type 独立渲染提交结果,
  type 理论标识,
} from '@lsby/writing-style-benchmark-ir-pipeline'
import type { Kysely } from 'kysely'
import * as z from 'zod-mcp'
import type { DB } from '../../types/db'

export type 动态MCP工具结果 = { content: { type: 'text'; text: string }[]; isError?: boolean }

export type 动态MCP工具定义 = { name: string; description: string; inputSchema: Record<string, unknown> }

let 理论标识枚举 = z.enum(['内容', '语域', '话语', '礼貌', '行为', '评价', '裁剪', '扩展', '结构', '词汇', '韵律'])

let 无参数模式 = z.object({}).strict()

let 查看历史IR参数模式 = z
  .object({
    sessionId: z.string().trim().min(1).describe('ir_start / ir_submit / ir_run_theory / ir_render 返回的 sessionId'),
    include_ir: z.boolean().optional().default(true).describe('是否返回结构化完整中间表示（IR）快照，默认 true'),
    include_payloads: z
      .boolean()
      .optional()
      .default(false)
      .describe('是否附带每一步的原始提交载荷 JSON，默认 false 以节省上下文'),
  })
  .strict()

let 单步理论调用参数模式 = z
  .object({
    sessionId: z.string().trim().min(1).describe('作为输入基础的历史会话 sessionId'),
    theory: 理论标识枚举.describe('要独立调用的理论标识（可通过 ir_list_theories 查看全部理论与参数）'),
    listener: z.string().trim().min(1).optional().describe('可选：临时覆盖听话人名称'),
    listener_description: z.string().trim().min(1).optional().describe('可选：临时覆盖听话人描述'),
    theory_params: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('可选：临时覆盖该理论的参数字段（例如 {"句长倾向":"极短碎句"}）'),
    payload_overrides: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('可选：按步骤索引字符串临时替换前置步骤载荷（例如 {"0":{...}}）'),
  })
  .strict()

let 独立渲染参数模式 = z
  .object({
    sessionId: z.string().trim().min(1).describe('作为渲染输入的历史会话 sessionId（需已完成 11 个理论）'),
    listener: z.string().trim().min(1).optional().describe('可选：临时覆盖听话人名称'),
    listener_description: z.string().trim().min(1).optional().describe('可选：临时覆盖听话人描述'),
    output_title: z.boolean().optional().describe('可选：临时覆盖是否输出标题'),
    paragraph_separator: z.string().optional().describe('可选：临时覆盖段落分隔符'),
    style_examples: z.array(z.string().trim().min(1)).optional().describe('可选：临时替换表层参考例句'),
    payload_overrides: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('可选：按步骤索引字符串临时替换历史步骤载荷'),
  })
  .strict()

let 提交单步结果参数模式 = z
  .object({
    stepSessionId: z.string().trim().min(1).describe('ir_run_theory 或 ir_render 返回的 stepSessionId'),
    payload: z.unknown().describe('严格符合对应步骤 jsonSchema 的 JSON 对象'),
  })
  .strict()

type 待提交单步记录 =
  | {
      类型: 'theory'
      用户id: string
      理论: 理论标识
      创建时间: number
      提交: (载荷: unknown) => Promise<单步理论提交结果>
    }
  | { 类型: 'render'; 用户id: string; 创建时间: number; 提交: (载荷: unknown) => Promise<独立渲染提交结果> }

let 单步超时毫秒 = 30 * 60 * 1000
let 待提交单步表 = new Map<string, 待提交单步记录>()

function 清理过期单步任务(): void {
  let 现在 = Date.now()
  for (let [id, 记录] of 待提交单步表.entries()) {
    if (现在 - 记录.创建时间 > 单步超时毫秒) {
      待提交单步表.delete(id)
    }
  }
}

function 转换JSONSchema(模式: z.ZodTypeAny): Record<string, unknown> {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return 副本
}

function 解析载荷覆盖(原始?: Record<string, unknown>): Record<number, unknown> | undefined {
  if (原始 === undefined) return undefined
  let 映射: Record<number, unknown> = {}
  for (let [键, 值] of Object.entries(原始)) {
    let 索引 = Number(键)
    if (!Number.isInteger(索引) || 索引 < 0) {
      throw new Error(`非法载荷覆盖索引：${键}`)
    }
    映射[索引] = 值
  }
  return 映射
}

async function 读取会话快照(数据库: Kysely<DB>, 用户id: string, 会话id: string): Promise<IR写作会话快照 | null> {
  let 行 = await 数据库
    .selectFrom('ir_writing_session')
    .select('snapshot')
    .where('id', '=', 会话id)
    .where('user_id', '=', 用户id)
    .executeTakeFirst()
  if (行 === undefined) return null
  return IR写作会话快照Schema.parse(JSON.parse(行.snapshot))
}

async function 保存新版本快照(数据库: Kysely<DB>, 用户id: string, 快照: IR写作会话快照): Promise<string> {
  let 新会话id = globalThis.crypto.randomUUID()
  let 新快照: IR写作会话快照 = { ...快照, 会话id: 新会话id }
  let 现在 = new Date().toISOString()
  await 数据库
    .insertInto('ir_writing_session')
    .values({ id: 新会话id, user_id: 用户id, snapshot: JSON.stringify(新快照), created_at: 现在, updated_at: 现在 })
    .execute()
  return 新会话id
}

export function 获得动态MCP工具定义列表(): 动态MCP工具定义[] {
  return [
    {
      name: 'ir_list_theories',
      description:
        '列出流水线全部 11 个语言学理论与最终渲染器的名称、职责、前置依赖、载荷槽位索引与参数 JSONSchema，方便按需查询或局部重跑。',
      inputSchema: 转换JSONSchema(无参数模式),
    },
    {
      name: 'ir_inspect',
      description:
        '查看指定 sessionId 的历史调用步骤与结构化中间表示（IR）快照（已完成会话在过期前均可查询），无需在上下文重复搬运大块 JSON。',
      inputSchema: 转换JSONSchema(查看历史IR参数模式),
    },
    {
      name: 'ir_run_theory',
      description:
        '基于已有历史 sessionId 的中间表示，独立调用某一个语言学理论（可临时覆盖人设、该理论参数或前置载荷），产出新的中间表示并生成新的 sessionId，不破坏原会话历史。',
      inputSchema: 转换JSONSchema(单步理论调用参数模式),
    },
    {
      name: 'ir_render',
      description:
        '基于已有完整 IR 的 sessionId，跳过前序理论直接独立调用最终渲染器重新成文（可临时覆盖排版或参考例句），并生成新的 sessionId。',
      inputSchema: 转换JSONSchema(独立渲染参数模式),
    },
    {
      name: 'ir_submit_step',
      description: '提交 ir_run_theory 或 ir_render 返回的 stepSessionId 单步推理结果。',
      inputSchema: 转换JSONSchema(提交单步结果参数模式),
    },
  ]
}

export async function 尝试执行动态MCP工具(
  数据库: Kysely<DB>,
  用户id: string,
  工具名: string,
  原始参数: Record<string, unknown>,
): Promise<动态MCP工具结果 | null> {
  清理过期单步任务()

  if (工具名 === 'ir_list_theories') {
    无参数模式.parse(原始参数)
    return { content: [{ type: 'text', text: JSON.stringify(查询理论目录()) }] }
  }

  if (工具名 === 'ir_inspect') {
    let 参数 = 查看历史IR参数模式.parse(原始参数)
    let 快照 = await 读取会话快照(数据库, 用户id, 参数.sessionId)
    if (快照 === null) {
      return { content: [{ type: 'text', text: `未找到或已过期会话：${参数.sessionId}` }], isError: true }
    }
    let 还原 = await 还原IR状态(快照)
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            sessionId: 快照.会话id,
            task: 快照.写作任务,
            kind: 快照.题目类型,
            style: 快照.风格,
            stepCount: 还原.步骤历史.length,
            steps: 还原.步骤历史.map((项) => ({
              stepIndex: 项.步骤索引,
              stepName: 项.步骤名称,
              ...(参数.include_payloads ? { payload: 项.载荷 } : {}),
            })),
            hasRenderManifest: 还原.渲染清单 !== null,
            text: 还原.正文,
            ...(参数.include_ir ? { ir: 还原.完整IR快照 } : {}),
          }),
        },
      ],
    }
  }

  if (工具名 === 'ir_run_theory') {
    let 参数 = 单步理论调用参数模式.parse(原始参数)
    let 基础快照 = await 读取会话快照(数据库, 用户id, 参数.sessionId)
    if (基础快照 === null) {
      return { content: [{ type: 'text', text: `未找到或已过期会话：${参数.sessionId}` }], isError: true }
    }
    let 结果 = await 启动单步理论调用({
      基础快照,
      理论: 参数.theory,
      临时人设:
        参数.listener !== undefined || 参数.listener_description !== undefined
          ? {
              ...(参数.listener !== undefined ? { 听话人: 参数.listener } : {}),
              ...(参数.listener_description !== undefined ? { 听话人描述: 参数.listener_description } : {}),
            }
          : undefined,
      临时理论参数: 参数.theory_params,
      载荷覆盖: 解析载荷覆盖(参数.payload_overrides),
    })
    if (结果.状态 === '已完成') {
      let 新会话id = await 保存新版本快照(数据库, 用户id, 结果.更新后快照)
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ status: 'completed', sessionId: 新会话id, theory: 结果.理论, ir: 结果.完整IR快照 }),
          },
        ],
      }
    }
    let stepSessionId = globalThis.crypto.randomUUID()
    待提交单步表.set(stepSessionId, { 类型: 'theory', 用户id, 理论: 结果.理论, 创建时间: Date.now(), 提交: 结果.提交 })
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            status: 'awaiting_input',
            stepSessionId,
            theory: 结果.理论,
            step: 结果.说明书.步骤,
            instruction: '请按 systemPrompt、userPrompt 与 jsonSchema 推理结果，并调用 ir_submit_step 提交。',
            systemPrompt: 结果.说明书.系统提示,
            userPrompt: 结果.说明书.用户提示,
            jsonSchema: 结果.说明书.jsonSchema,
          }),
        },
      ],
    }
  }

  if (工具名 === 'ir_render') {
    let 参数 = 独立渲染参数模式.parse(原始参数)
    let 基础快照 = await 读取会话快照(数据库, 用户id, 参数.sessionId)
    if (基础快照 === null) {
      return { content: [{ type: 'text', text: `未找到或已过期会话：${参数.sessionId}` }], isError: true }
    }
    let 结果 = await 启动独立渲染({
      基础快照,
      临时人设:
        参数.listener !== undefined || 参数.listener_description !== undefined
          ? {
              ...(参数.listener !== undefined ? { 听话人: 参数.listener } : {}),
              ...(参数.listener_description !== undefined ? { 听话人描述: 参数.listener_description } : {}),
            }
          : undefined,
      临时成文排版:
        参数.output_title !== undefined || 参数.paragraph_separator !== undefined
          ? {
              ...(参数.output_title !== undefined ? { 输出标题: 参数.output_title } : {}),
              ...(参数.paragraph_separator !== undefined ? { 段落分隔符: 参数.paragraph_separator } : {}),
            }
          : undefined,
      临时风格例句: 参数.style_examples,
      载荷覆盖: 解析载荷覆盖(参数.payload_overrides),
    })
    let stepSessionId = globalThis.crypto.randomUUID()
    待提交单步表.set(stepSessionId, { 类型: 'render', 用户id, 创建时间: Date.now(), 提交: 结果.提交 })
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            status: 'awaiting_input',
            stepSessionId,
            step: 结果.说明书.步骤,
            instruction: '请按 systemPrompt、userPrompt 与 jsonSchema 推理结果，并调用 ir_submit_step 提交。',
            systemPrompt: 结果.说明书.系统提示,
            userPrompt: 结果.说明书.用户提示,
            jsonSchema: 结果.说明书.jsonSchema,
          }),
        },
      ],
    }
  }

  if (工具名 === 'ir_submit_step') {
    let 参数 = 提交单步结果参数模式.parse(原始参数)
    let 任务 = 待提交单步表.get(参数.stepSessionId)
    if (任务 === undefined || 任务.用户id !== 用户id) {
      return { content: [{ type: 'text', text: `未找到或已过期单步任务：${参数.stepSessionId}` }], isError: true }
    }
    if (任务.类型 === 'theory') {
      let 结果 = await 任务.提交(参数.payload)
      if (结果.状态 === '校验失败') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                status: 'validation_error',
                stepSessionId: 参数.stepSessionId,
                error: 结果.错误信息,
                instruction: '未通过校验，请修复后重新调用 ir_submit_step 提交。',
                step: 结果.说明书.步骤,
                systemPrompt: 结果.说明书.系统提示,
                userPrompt: 结果.说明书.用户提示,
                jsonSchema: 结果.说明书.jsonSchema,
              }),
            },
          ],
        }
      }
      待提交单步表.delete(参数.stepSessionId)
      let 新会话id = await 保存新版本快照(数据库, 用户id, 结果.更新后快照)
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ status: 'completed', sessionId: 新会话id, theory: 结果.理论, ir: 结果.完整IR快照 }),
          },
        ],
      }
    }
    let 结果 = await 任务.提交(参数.payload)
    if (结果.状态 === '校验失败') {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              status: 'validation_error',
              stepSessionId: 参数.stepSessionId,
              error: 结果.错误信息,
              instruction: '未通过校验，请修复后重新调用 ir_submit_step 提交。',
              step: 结果.说明书.步骤,
              systemPrompt: 结果.说明书.系统提示,
              userPrompt: 结果.说明书.用户提示,
              jsonSchema: 结果.说明书.jsonSchema,
            }),
          },
        ],
      }
    }
    待提交单步表.delete(参数.stepSessionId)
    let 新会话id = await 保存新版本快照(数据库, 用户id, 结果.更新后快照)
    return {
      content: [{ type: 'text', text: JSON.stringify({ status: 'completed', sessionId: 新会话id, text: 结果.正文 }) }],
    }
  }

  return null
}
