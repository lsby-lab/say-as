import { z } from 'zod'
import { 全局资源 } from '../../global/global'
import { 统计流程进度, type 写作任务, type 写作结束 } from '../../model/writing/writing-task-contract'
import type { 智能体作答台 } from './writing-agent-desk'
import { 列出写作任务, 启动写作任务, 获得智能体作答台, 读取写作任务 } from './writing-task-logic'

export type 写作MCP工具结果 = { content: { type: 'text'; text: string }[]; isError?: boolean }

export type 写作MCP工具定义 = { name: string; description: string; inputSchema: Record<string, unknown> }

let 写作参数模式 = z
  .object({
    request: z
      .string()
      .trim()
      .min(1)
      .describe(
        '用户的完整要求，尽量用用户的原话。涉及现成文字（改稿、仿写、提问）时把原文一并放进来，开始前和用户聊过的内容也原样附上，不要替用户概括或补充要求',
      ),
    previous_task_id: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('接着修改之前某次任务的成稿时填它的 task_id，此时 request 只写修改意见，不必再贴原文'),
  })
  .strict()

let 提交参数模式 = z
  .object({
    task_id: z.string().trim().min(1).describe('write 返回的 task_id'),
    step_id: z.string().trim().min(1).describe('正在回答的步骤的 step_id'),
    answer: z.string().trim().min(1).describe('这一步的回答：一个完整的 JSON 对象的文本，不加代码块和解释'),
  })
  .strict()

let 查询参数模式 = z.object({ task_id: z.string().trim().min(1).describe('write 返回的 task_id') }).strict()

let 工具名模式 = z.enum(['write', 'submit_writing_step', 'get_writing_task', 'list_writing_tasks'])

let 无参数模式 = z.object({}).strict()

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
        '新写、改稿、仿写、续写或就稿件提问都用它。Say As 把写作拆成多个步骤，由你自己逐步作答，不需要另外的模型；用户能在工作台页面实时看到流程图和进度。' +
        '调用后返回第一步的 prompt，请按其中的要求认真作答，用 submit_writing_step 提交，再继续回答返回的下一步，直到 status 为「成功」。' +
        '不要跳过步骤自己写成稿。\n\n' +
        '动笔之前，可以考虑结合实际情况，想几个不同的切入点和用户交流。从题目自己身上长出来的切入点，往往比换个题目也能用的更有意思。\n\n' +
        '作品是用户的，由用户决定想掌控到什么程度。从用户的话里体会这一点：有人想亲自定每个细节，有人只想看结果，也有人会中途改变主意，跟着调整就好。' +
        '开始之前和进行当中，遇到不懂或拿不准的地方，直接去问用户，等回答后再继续，不要自己埋头猜。用户表示交给你决定时，就放手去做。' +
        '任务会停在当前步骤等你，可以和用户来回聊多轮。已提交的步骤不能修改。用户的回答请按原话带进后面的作答。',
      inputSchema: 转换JSONSchema(写作参数模式),
    },
    {
      name: 'submit_writing_step',
      description:
        '提交当前步骤的回答，返回下一步的 prompt 或最终结果。每一步的 prompt 只含新增内容，请结合本任务之前的步骤作答；回答没有通过校验时会返回原因，按原因改好再提交。成功时 text 为成稿，请原样交给用户，不要改写。',
      inputSchema: 转换JSONSchema(提交参数模式),
    },
    {
      name: 'get_writing_task',
      description: '查询写作任务的状态、待回答的步骤或成稿。没有收到 submit_writing_step 的回应时，用它找回当前步骤。',
      inputSchema: 转换JSONSchema(查询参数模式),
    },
    {
      name: 'list_writing_tasks',
      description: '列出最近的写作任务，用于找到要接着修改的那一次。',
      inputSchema: 转换JSONSchema(无参数模式),
    },
  ]
}

function 文本结果(数据: unknown): 写作MCP工具结果 {
  return { content: [{ type: 'text', text: JSON.stringify(数据) }] }
}

function 错误结果(消息: string): 写作MCP工具结果 {
  return { content: [{ type: 'text', text: 消息 }], isError: true }
}

function 描述结束(任务id: string, 结束: 写作结束): Record<string, unknown> {
  return {
    task_id: 任务id,
    status: 结束.status,
    ...(结束.text === null ? {} : { text: 结束.text }),
    ...(结束.error === null ? {} : { error: 结束.error }),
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
            ? '正在规划步骤'
            : `已完成 ${String(进度.已完成)}/${String(进度.总数)} 步${进度.当前 === null ? '' : `，正在进行：${进度.当前}`}`,
      }
    }
    case '成功':
    case '失败':
    case '已中断':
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
        next: '按 prompt 作答，再用 submit_writing_step 提交。这一步如果要用到用户没说过、你又拿不准的内容，先问用户再作答；用户已经交给你决定的，就自己定',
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
        let { 任务, 作答台 } = await 启动写作任务(数据库, 用户id, {
          request: 参数.request,
          previousTaskId: 参数.previous_task_id ?? null,
        })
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
        let 参数 = 查询参数模式.parse(原始参数)
        let 任务 = await 读取写作任务(数据库, 用户id, 参数.task_id)
        if (任务 === null) return 错误结果(`没有找到写作任务：${参数.task_id}`)
        let 作答台 = 获得智能体作答台(任务.id)
        return 文本结果(作答台 === null ? 描述任务(任务) : await 描述动向(任务.id, 作答台))
      }
      case 'list_writing_tasks': {
        无参数模式.parse(原始参数)
        let 任务列表 = await 列出写作任务(数据库, 用户id)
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
    }
  } catch (错误) {
    return 错误结果(`执行失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
  }
}
