import dotenv from 'dotenv'
import path from 'node:path'
import { z } from 'zod'
import { 读取环境文件明文 } from '../setup/env-crypto-core.mjs'

let 根目录 = path.resolve(import.meta.dirname, '../..')

function 读取开发端口(): number {
  let 明文 = 读取环境文件明文(根目录, '.env/.env.development.web')
  let 变量 = dotenv.parse(明文)
  let 端口 = Number(变量['APP_PORT'])
  if (Number.isInteger(端口) === false || 端口 <= 0) {
    throw new Error('无法从 .env/.env.development.web 读取有效的 APP_PORT')
  }
  return 端口
}

type 参数集 = {
  request: string
  aiId?: string
  temperature?: number
  topP?: number
  maxTokens?: number
  reasoningEffort?: 'low' | 'medium' | 'high'
  theories: Record<string, string>
  lexicon?: string
}

function 解析参数(argv: string[]): 参数集 {
  let 读取值 = (索引: number, 标志: string): string => {
    let 值 = argv[索引 + 1]
    if (值 === undefined || 值.startsWith('--')) throw new Error(`参数 ${标志} 缺少值`)
    return 值
  }

  let request = ''
  let aiId: string | undefined
  let temperature: number | undefined
  let topP: number | undefined
  let maxTokens: number | undefined
  let reasoningEffort: 'low' | 'medium' | 'high' | undefined
  let theories: Record<string, string> = {}
  let lexicon: string | undefined

  let 理论参数映射 = new Map<string, string>([
    ['--leading', '切入点'],
    ['--structure', '结构与衔接'],
    ['--tone', '语气与用词'],
    ['--content', '内容与细节'],
    ['--dialogue', '对话与视角'],
  ])

  let 处理器映射 = new Map<string, (值: string) => void>([
    [
      '--request',
      (值): void => {
        request = 值
      },
    ],
    [
      '--ai',
      (值): void => {
        aiId = 值
      },
    ],
    [
      '--temperature',
      (值): void => {
        temperature = Number(值)
      },
    ],
    [
      '--top-p',
      (值): void => {
        topP = Number(值)
      },
    ],
    [
      '--max-tokens',
      (值): void => {
        maxTokens = Number(值)
      },
    ],
    [
      '--reasoning-effort',
      (值): void => {
        if (值 !== 'low' && 值 !== 'medium' && 值 !== 'high') {
          throw new Error('--reasoning-effort 只能是 low / medium / high')
        }
        reasoningEffort = 值
      },
    ],
    [
      '--lexicon',
      (值): void => {
        lexicon = 值
      },
    ],
    [
      '--seed',
      (值): void => {
        lexicon = 值
      },
    ],
  ])

  for (let i = 0; i < argv.length; i++) {
    let 项 = argv[i]
    if (项 === undefined) continue
    let 理论维度 = 理论参数映射.get(项)
    if (理论维度 !== undefined) {
      theories[理论维度] = 读取值(i++, 项)
      continue
    }
    let 处理器 = 处理器映射.get(项)
    if (处理器 === undefined) throw new Error(`未知参数：${项}`)
    处理器(读取值(i++, 项))
  }

  if (request.trim() === '') throw new Error('必须提供 --request 参数')
  return {
    request,
    ...(aiId !== undefined ? { aiId } : {}),
    ...(temperature !== undefined ? { temperature } : {}),
    ...(topP !== undefined ? { topP } : {}),
    ...(maxTokens !== undefined ? { maxTokens } : {}),
    ...(reasoningEffort !== undefined ? { reasoningEffort } : {}),
    theories,
    ...(lexicon !== undefined ? { lexicon } : {}),
  }
}

let 启动返回Schema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('success'), data: z.object({ task: z.object({ id: z.string() }).passthrough() }) }),
  z.object({ status: z.literal('fail'), data: z.string() }),
])

let 查询返回Schema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('success'),
    data: z.object({
      task: z
        .object({
          id: z.string(),
          status: z.string(),
          text: z.string().nullable(),
          error: z.string().nullable(),
          elapsedMs: z.number().nullable(),
          flow: z
            .object({
              节点列表: z.array(z.object({ 名称: z.string(), 参数: z.string(), 耗时毫秒: z.number().nullable() })),
            })
            .nullable(),
        })
        .passthrough(),
    }),
  }),
  z.object({ status: z.literal('fail'), data: z.string() }),
])

async function 主函数(): Promise<void> {
  let 参数 = 解析参数(process.argv.slice(2))
  let 端口 = 读取开发端口()
  let 基址 = `http://127.0.0.1:${String(端口)}`

  let 模型参数: Record<string, unknown> = {
    ...(参数.temperature !== undefined ? { temperature: 参数.temperature } : {}),
    ...(参数.topP !== undefined ? { topP: 参数.topP } : {}),
    ...(参数.maxTokens !== undefined ? { maxTokens: 参数.maxTokens } : {}),
    ...(参数.reasoningEffort !== undefined ? { reasoningEffort: 参数.reasoningEffort } : {}),
  }

  let 启动响应 = await fetch(`${基址}/api/project/writing-debug/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      request: 参数.request,
      existingText: null,
      ...(参数.aiId !== undefined ? { aiId: 参数.aiId } : {}),
      ...(Object.keys(模型参数).length > 0 ? { modelParams: 模型参数 } : {}),
      ...(Object.keys(参数.theories).length > 0 ? { theories: 参数.theories } : {}),
      ...(参数.lexicon !== undefined ? { lexicon: 参数.lexicon } : {}),
    }),
  })
  let 启动结果 = 启动返回Schema.parse(await 启动响应.json())
  if (启动结果.status === 'fail') throw new Error(`启动失败：${启动结果.data}`)

  let taskId = 启动结果.data.task.id
  console.log(`已启动调试任务: ${taskId}`)

  for (;;) {
    await new Promise((resolve) => globalThis.setTimeout(resolve, 3000))
    let 查询响应 = await fetch(`${基址}/api/project/writing-debug/get`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    })
    let 查询结果 = 查询返回Schema.parse(await 查询响应.json())
    if (查询结果.status === 'fail') throw new Error(`查询失败：${查询结果.data}`)

    let 任务 = 查询结果.data.task
    if (任务.status === '运行中') continue

    console.log(`任务结束: ${任务.status} (总耗时 ${String(任务.elapsedMs ?? 0)} ms)`)
    if (任务.flow !== null) {
      for (let 节点 of 任务.flow.节点列表) {
        console.log(`- ${节点.名称} (${String(节点.耗时毫秒 ?? 0)} ms): ${节点.参数}`)
      }
    }
    if (任务.error !== null) console.error(`错误: ${任务.error}`)
    if (任务.text !== null) console.log(`\n=== 成稿 ===\n${任务.text}`)
    break
  }
}

主函数().catch((错误: unknown) => {
  console.error(错误 instanceof Error ? 错误.message : String(错误))
  process.exit(1)
})
