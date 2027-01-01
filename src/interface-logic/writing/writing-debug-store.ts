import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { 写作任务Schema, 写作消息Schema } from '../../model/writing/task/writing-task-contract'

export let 自动演化运行记录Schema = z
  .object({
    aiId: z.string(),
    model: z.string(),
    baseUrl: z.string(),
    modelParams: z.record(z.string(), z.unknown()),
    positiveTags: z.array(z.string()),
    negativeTags: z.array(z.string()),
    targetScore: z.number(),
    maxSteps: z.number(),
    parentSnapshotId: z.string().nullable(),
    startedAt: z.string(),
    operatorSystemPrompt: z.string().optional(),
    judgeSystemPrompt: z.string().optional(),
  })
  .strict()

export type 自动演化运行记录 = z.infer<typeof 自动演化运行记录Schema>

export let 调试元信息Schema = z
  .object({
    aiId: z.string(),
    model: z.string(),
    baseUrl: z.string(),
    modelParams: z.record(z.string(), z.unknown()),
    theories: z.record(z.string(), z.string()),
    existingText: z.string().nullable(),
    autoEvolveRuns: z.array(自动演化运行记录Schema).optional(),
  })
  .strict()

export type 调试元信息 = z.infer<typeof 调试元信息Schema>

let 调试存档Schema = z
  .object({ task: 写作任务Schema, messages: z.array(写作消息Schema), meta: 调试元信息Schema.optional() })
  .strict()

export type 调试存档 = z.infer<typeof 调试存档Schema>

let 最大历史条数 = 50

function 获得历史目录(): string {
  let 显式根 = process.env['PROJECT_ROOT_DIR']
  let 根目录 =
    显式根 !== undefined && 显式根 !== '' ? path.resolve(显式根) : path.resolve(import.meta.dirname, '../../..')
  return path.join(根目录, 'db', 'writing-debug-history')
}

export async function 保存调试存档(存档: 调试存档): Promise<void> {
  let 目录 = 获得历史目录()
  await fs.mkdir(目录, { recursive: true })
  let 文件 = path.join(目录, `${存档.task.id}.json`)
  await fs.writeFile(文件, JSON.stringify(存档, null, 2), 'utf8')
}

export async function 读取全部调试存档(): Promise<调试存档[]> {
  let 目录 = 获得历史目录()
  let 文件列表: string[]
  try {
    文件列表 = await fs.readdir(目录)
  } catch {
    return []
  }
  let 结果: 调试存档[] = []
  for (let 名称 of 文件列表) {
    if (名称.endsWith('.json') === false) continue
    try {
      let 原文 = await fs.readFile(path.join(目录, 名称), 'utf8')
      let 解析 = 调试存档Schema.safeParse(JSON.parse(原文))
      if (解析.success === true) 结果.push(解析.data)
    } catch {
      // 跳过损坏的历史文件
    }
  }
  结果.sort((甲, 乙) => 乙.task.createdAt.localeCompare(甲.task.createdAt))
  return 结果.slice(0, 最大历史条数)
}

export async function 读取单条调试存档(任务id: string): Promise<调试存档 | null> {
  if (/^[a-zA-Z0-9-]+$/u.test(任务id) === false) return null
  let 文件 = path.join(获得历史目录(), `${任务id}.json`)
  try {
    let 原文 = await fs.readFile(文件, 'utf8')
    let 解析 = 调试存档Schema.safeParse(JSON.parse(原文))
    return 解析.success ? 解析.data : null
  } catch {
    return null
  }
}

export async function 删除调试存档(任务id: string): Promise<void> {
  if (/^[a-zA-Z0-9-]+$/u.test(任务id) === false) return
  let 文件 = path.join(获得历史目录(), `${任务id}.json`)
  await fs.rm(文件, { force: true })
}
