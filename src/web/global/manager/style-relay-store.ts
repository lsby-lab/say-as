import * as z from 'zod-mcp'
import { 项目标识 } from '../../../app/meta-info'
import { 获得环境变量 } from '../../../global/env/env'
import { 文风中转登记, 文风中转登记模式 } from '../../../model/style/style-relay-contract'

let 存储名称 = `${项目标识}-style-relay`
let 本地登记模式 = 文风中转登记模式.extend({ origin: z.string().url() }).strict()
export type 本地中转登记 = z.infer<typeof 本地登记模式>

export function 获得中转地址(): string {
  let 地址 = new URL(获得环境变量().MCP_RELAY_URL)
  if (
    地址.protocol !== 'https:' &&
    !(地址.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(地址.hostname))
  ) {
    throw new Error('MCP 中转地址必须使用 HTTPS')
  }
  return 地址.origin
}

export function 读取中转登记(): 本地中转登记 | null {
  let 内容 = localStorage.getItem(存储名称)
  if (内容 === null) return null
  return 本地登记模式.parse(JSON.parse(内容))
}

export function 删除本地中转登记(): void {
  localStorage.removeItem(存储名称)
}

export async function 创建中转登记(): Promise<本地中转登记> {
  let origin = 获得中转地址()
  let 响应 = await fetch(`${origin}/connections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: 1 }),
    signal: AbortSignal.timeout(15_000),
  })
  if (响应.ok === false) throw new Error(`创建 AI 连接失败（${响应.status}）`)
  let 登记: 文风中转登记 = 文风中转登记模式.parse(await 响应.json())
  let 本地登记 = { ...登记, origin }
  localStorage.setItem(存储名称, JSON.stringify(本地登记))
  return 本地登记
}

export async function 撤销中转登记(登记: 本地中转登记): Promise<void> {
  let 响应 = await fetch(`${登记.origin}/connections/${登记.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${登记.browserToken}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (响应.ok === false && 响应.status !== 404 && 响应.status !== 410) {
    throw new Error(`撤销 AI 连接失败（${响应.status}），连接配置已保留，请重试`)
  }
  删除本地中转登记()
}

export function 构造中转MCP地址(登记: 本地中转登记): string {
  return `${登记.origin}/connections/${登记.id}/mcp`
}
