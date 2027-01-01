import { z } from 'zod'
import { 全局资源 } from '../../global/global'
import { 全部评价标签, 反向标签预设组, 正向标签预设组 } from '../../model/writing/index'
import {
  写作任务状态Schema,
  写作任务类型Schema,
  启动写作参数Schema,
  提取已定问答,
  统计流程进度,
  type 写作任务,
  type 写作结束,
} from '../../model/writing/task/writing-task-contract'
import type { 智能体作答台 } from './writing-agent-desk'
import {
  列出写作任务,
  删除写作任务,
  启动写作任务,
  恢复写作任务,
  暂停写作任务,
  获得智能体作答台,
  读取写作任务,
  读取写作消息,
} from './writing-task-logic'

export type 写作MCP工具结果 = { content: { type: 'text'; text: string }[]; isError?: boolean }

export type 写作MCP工具定义 = { name: string; description: string; inputSchema: Record<string, unknown> }

let 正向标签列表文本 = 全部评价标签
  .filter((项) => 项.方向 === '正向')
  .map((项) => 项.名称)
  .join('、')
let 反向标签列表文本 = 全部评价标签
  .filter((项) => 项.方向 === '反向')
  .map((项) => 项.名称)
  .join('、')

let 写作参数模式 = z
  .object({
    request: z
      .string()
      .trim()
      .min(1)
      .describe(
        '用户的完整要求，尽量用用户的原话。文章要用到的背景、事实、人名和数字一并放进来，开始前和用户聊过的内容也原样附上，不要替用户概括或补充要求',
      ),
    task_type: 写作任务类型Schema
      .optional()
      .describe('任务类型：新写、重写、修改。不填时无原文默认新写，有 previous_task_id 或 existing_text 默认重写'),
    previous_task_id: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('接着修改或重写之前某次任务的成稿时填它的 task_id，此时 request 写具体要求'),
    existing_text: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('要重写或修改的外部稿件原文；与 previous_task_id 最多填一个'),
    positive_tags: z
      .array(z.string().trim().min(1))
      .min(1)
      .optional()
      .describe(
        `正向评分标签（默认：${正向标签预设组[0]?.标签列表.join('、') ?? ''}）。内置可选：${正向标签列表文本}，也可传自定义标签`,
      ),
    negative_tags: z
      .array(z.string().trim().min(1))
      .optional()
      .describe(
        `反向扣分标签（默认：${反向标签预设组[0]?.标签列表.join('、') ?? ''}）。内置可选：${反向标签列表文本}，也可传自定义标签`,
      ),
    target_score: z.number().int().min(1).max(100).optional().describe('目标通过分数线（1~100），默认 85'),
    max_steps: z.number().int().min(1).max(12).optional().describe('最大演化轮数（1~12），默认 6'),
  })
  .strict()

let 提交参数模式 = z
  .object({
    task_id: z.string().trim().min(1).describe('write 返回的 task_id'),
    step_id: z.string().trim().min(1).describe('正在回答的步骤的 step_id'),
    answer: z
      .string()
      .trim()
      .min(1)
      .describe('这一步的回答，格式照 prompt 里写的来：JSON 或大白话文字；不加代码块标记'),
  })
  .strict()

let 查询参数模式 = z.object({ task_id: z.string().trim().min(1).describe('write 返回的 task_id') }).strict()

let 查看参数模式 = 查询参数模式
  .extend({ include_text: z.boolean().optional().describe('写完后是否附带当前最新的正文内容（默认 false）') })
  .strict()

let 恢复参数模式 = z
  .object({
    task_id: z.string().trim().min(1).describe('要恢复的任务的 task_id'),
    include_history: z
      .boolean()
      .optional()
      .describe('是否在返回结果中附带之前已定下的问答（默认 true，新对话恢复时建议保留）'),
  })
  .strict()

let 列表参数模式 = z
  .object({
    status: 写作任务状态Schema
      .optional()
      .describe('按任务状态筛选：运行中、未完成、成功、失败；不填则返回全部最近任务'),
  })
  .strict()

let 工具名模式 = z.enum([
  'write',
  'submit_writing_step',
  'get_writing_task',
  'list_writing_tasks',
  'pause_writing_task',
  'resume_writing_task',
  'delete_writing_task',
])

function 转换JSONSchema(模式: z.ZodTypeAny): Record<string, unknown> {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return 副本
}

export function 获得写作MCP工具定义列表(): 写作MCP工具定义[] {
  return [
    {
      name: 'write',
      description:
        '新写、重写或改稿都用它。Say As 采用「初始命题 → 严格评审打分 → 选理论演化 → 达标结束」的迭代循环，每一步都由你自己作答，不额外调用其他模型；用户能在工作台页面实时看到进度。\n\n' +
        '调用后返回第一步的 prompt（新写先生成初始命题，重写/改稿由程序按行拆好后直接进入初始评估），请按 prompt 要求输出合法 JSON 并用 submit_writing_step 提交，再继续回答返回的下一步，直到 status 为「成功」。\n' +
        '遇到评审步骤时请严格切换为客观评审视角，对照正/反向标签如实打分；遇到演化步骤时请从理论库挑选 1~3 个最对症的理论并输出完整数组。\n\n' +
        '开始之前先弄清要写什么、背景和事实是否齐全，缺了就问用户，不要自己编。任务会停在当前步骤等你，可以和用户来回聊多轮后再提交。',
      inputSchema: 转换JSONSchema(写作参数模式),
    },
    {
      name: 'submit_writing_step',
      description:
        '提交当前步骤的回答，返回下一步的 prompt 或最终结果。回答没有通过检查时会返回原因，按原因改好再提交。成功时 text 为成稿，请原样交给用户，不要擅自改写。',
      inputSchema: 转换JSONSchema(提交参数模式),
    },
    {
      name: 'get_writing_task',
      description: '查询写作任务的状态、待回答的步骤或成稿。没有收到 submit_writing_step 的回应时，用它找回当前步骤。',
      inputSchema: 转换JSONSchema(查看参数模式),
    },
    {
      name: 'list_writing_tasks',
      description: '列出最近的写作任务，可按状态筛选，用于找到要查看、恢复或接着修改的任务。',
      inputSchema: 转换JSONSchema(列表参数模式),
    },
    {
      name: 'pause_writing_task',
      description: '暂停正在运行的写作任务，保留已完成步骤的进度并标记为未完成，之后可通过 resume_writing_task 继续。',
      inputSchema: 转换JSONSchema(查询参数模式),
    },
    {
      name: 'resume_writing_task',
      description:
        '恢复未完成或失败的写作任务，从上一次未完成的步骤继续执行，并返回之前已定下的问答和当前待回答步骤的 prompt。',
      inputSchema: 转换JSONSchema(恢复参数模式),
    },
    {
      name: 'delete_writing_task',
      description: '删除不再需要的写作任务（不能删除正在运行中的任务，需先暂停或等其结束）。',
      inputSchema: 转换JSONSchema(查询参数模式),
    },
  ]
}

function 文本结果(数据: unknown): 写作MCP工具结果 {
  return { content: [{ type: 'text', text: JSON.stringify(数据) }] }
}

function 错误结果(消息: string): 写作MCP工具结果 {
  return { content: [{ type: 'text', text: 消息 }], isError: true }
}

let 未完成说明 =
  '任务没有在运行，现在提交的回答不会被收下。先停下来，等用户要求继续时，再用 resume_writing_task 恢复并回答它返回的步骤'

function 描述结束(任务id: string, 结束: 写作结束): Record<string, unknown> {
  return {
    task_id: 任务id,
    status: 结束.status,
    // 没有写完时，写到一半的正文不能当作结果交给用户
    ...(结束.status !== '成功' || 结束.text === null ? {} : { text: 结束.text }),
    ...(结束.error === null ? {} : { error: 结束.error }),
    ...(结束.status === '未完成' ? { next: 未完成说明 } : {}),
  }
}

function 描述任务(任务: 写作任务): Record<string, unknown> {
  let 基本 = { task_id: 任务.id, status: 任务.status }
  switch (任务.status) {
    case '运行中': {
      let 进度 = 任务.flow === null ? null : 统计流程进度(任务.flow)
      return {
        ...基本,
        progress:
          进度 === null
            ? '正在开始'
            : `共 ${String(进度.总数)} 步，已完成 ${String(进度.已完成)} 步${进度.当前 === null ? '' : `，正在进行：${进度.当前}`}`,
      }
    }
    case '成功':
    case '失败':
    case '未完成':
      return 描述结束(任务.id, 任务)
  }
}

async function 描述动向(任务id: string, 作答台: 智能体作答台): Promise<Record<string, unknown>> {
  let 动向 = await 作答台.取得动向()
  switch (动向.类型) {
    case '提问':
      return {
        task_id: 任务id,
        status: '运行中',
        step_id: 动向.步骤.步骤id,
        step: 动向.步骤.阶段,
        ...(动向.步骤.轮次 > 1 ? { attempt: 动向.步骤.轮次 } : {}),
        prompt: 动向.步骤.提示,
        next: '拿不准的先问用户，再作答并用 submit_writing_step 提交',
      }
    case '结束':
      return 描述结束(任务id, 动向.结束)
  }
}

export async function 执行写作MCP工具(
  用户id: string,
  工具名: string,
  原始参数: Record<string, unknown>,
): Promise<写作MCP工具结果> {
  let 数据库 = 全局资源.获得数据库().获得句柄()
  let 已知工具 = 工具名模式.safeParse(工具名)
  if (已知工具.success === false) return 错误结果(`未知的 MCP 工具：${工具名}`)
  try {
    switch (已知工具.data) {
      case 'write': {
        let 参数 = 写作参数模式.parse(原始参数)
        let { 任务, 作答台 } = await 启动写作任务(
          数据库,
          用户id,
          启动写作参数Schema.parse({
            request: 参数.request,
            taskType: 参数.task_type,
            previousTaskId: 参数.previous_task_id ?? null,
            existingText: 参数.existing_text ?? null,
            positiveTags: 参数.positive_tags,
            negativeTags: 参数.negative_tags,
            targetScore: 参数.target_score,
            maxSteps: 参数.max_steps,
          }),
        )
        return 文本结果(await 描述动向(任务.id, 作答台))
      }
      case 'submit_writing_step': {
        let 参数 = 提交参数模式.parse(原始参数)
        let 任务 = await 读取写作任务(数据库, 用户id, 参数.task_id)
        if (任务 === null) return 错误结果(`没有找到写作任务：${参数.task_id}`)
        let 作答台 = 获得智能体作答台(任务.id)
        if (作答台 === null) return 文本结果(描述任务(任务))
        作答台.交卷(参数.step_id, 参数.answer)
        return 文本结果(await 描述动向(任务.id, 作答台))
      }
      case 'get_writing_task': {
        let 参数 = 查看参数模式.parse(原始参数)
        let 任务 = await 读取写作任务(数据库, 用户id, 参数.task_id)
        if (任务 === null) return 错误结果(`没有找到写作任务：${参数.task_id}`)
        let 作答台 = 获得智能体作答台(任务.id)
        if (作答台 === null) return 文本结果(描述任务(任务))
        let 当前正文 = 参数.include_text === true ? 任务.text : null
        return 文本结果({
          ...(await 描述动向(任务.id, 作答台)),
          ...(当前正文 === null ? {} : { current_text: 当前正文 }),
        })
      }
      case 'list_writing_tasks': {
        let 参数 = 列表参数模式.parse(原始参数)
        let 任务列表 = await 列出写作任务(数据库, 用户id, 参数.status)
        return 文本结果({
          tasks: 任务列表.map((任务) => ({
            task_id: 任务.id,
            status: 任务.status,
            created_at: 任务.createdAt,
            request: 任务.request.length > 200 ? `${任务.request.slice(0, 200)}…` : 任务.request,
            previous_task_id: 任务.previousTaskId,
          })),
        })
      }
      case 'pause_writing_task': {
        let 参数 = 查询参数模式.parse(原始参数)
        let 任务 = await 暂停写作任务(数据库, 用户id, 参数.task_id)
        return 文本结果(描述任务(任务))
      }
      case 'resume_writing_task': {
        let 参数 = 恢复参数模式.parse(原始参数)
        let { 任务, 作答台 } = await 恢复写作任务(数据库, 用户id, 参数.task_id)
        let 动向 = await 描述动向(任务.id, 作答台)
        if (参数.include_history === false) return 文本结果(动向)
        let 历史 = 提取已定问答(await 读取写作消息(数据库, 任务.id)).map((项) => ({
          step: 项.节点 ?? '开始',
          prompt: 项.提问,
          answer: 项.回答,
        }))
        return 文本结果({ ...动向, request: 任务.request, history: 历史 })
      }
      case 'delete_writing_task': {
        let 参数 = 查询参数模式.parse(原始参数)
        await 删除写作任务(数据库, 用户id, 参数.task_id)
        return 文本结果({ task_id: 参数.task_id, deleted: true })
      }
    }
  } catch (错误) {
    return 错误结果(`执行失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
  }
}
