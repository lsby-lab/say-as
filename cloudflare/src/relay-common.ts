import { z } from 'zod-mcp'
import { 文风中转最大消息字节 } from '../../src/model/style/style-relay-contract'

export type 中转环境 = {
  RELAY: DurableObjectNamespace
  REGISTRATION_LIMIT: RateLimit
  REQUEST_LIMIT: RateLimit
  ALLOWED_ORIGINS: string
  RELAY_ADMIN_TOKEN: string
}

export let 登记保存期限 = 90 * 24 * 60 * 60 * 1000
export let 登记模式 = z
  .object({ id: z.string().uuid(), tokenHash: z.string(), browserTokenHash: z.string(), expiresAt: z.number() })
  .strict()
export type 登记 = z.infer<typeof 登记模式>

export function JSON响应(数据: object, 状态码 = 200): Response {
  return Response.json(数据, { status: 状态码, headers: { 'Cache-Control': 'no-store' } })
}

export async function 哈希(内容: string): Promise<string> {
  let 数据 = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(内容))
  return Array.from(new Uint8Array(数据), (字节): string => 字节.toString(16).padStart(2, '0')).join('')
}

export function 随机令牌(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (字节): string =>
    字节.toString(16).padStart(2, '0'),
  ).join('')
}

export function 读取Bearer(请求: Request): string | null {
  let 头 = 请求.headers.get('Authorization')
  return 头?.startsWith('Bearer ') === true ? 头.slice(7) : null
}

export function 读取允许来源(环境: 中转环境): string[] {
  if (环境.ALLOWED_ORIGINS.length > 16_384) throw new Error('允许来源配置过大')
  return z.array(z.string().url()).min(1).parse(JSON.parse(环境.ALLOWED_ORIGINS))
}

export async function 读取受限文本(请求: Request, 最大字节: number = 文风中转最大消息字节): Promise<string> {
  if (请求.body === null) throw new Error('请求正文为空')
  let 读取器 = 请求.body.getReader()
  let 解码器 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false })
  let 字节数 = 0
  let 内容 = ''
  let 计时器: ReturnType<typeof setTimeout> | undefined
  let 截止 = new Promise<never>((_resolve, reject): void => {
    计时器 = setTimeout((): void => reject(new Error('读取请求正文超时')), 10_000)
  })
  try {
    while (true) {
      let 数据 = await Promise.race([读取器.read(), 截止])
      if (数据.done === true) break
      字节数 += 数据.value.byteLength
      if (字节数 > 最大字节) throw new Error('请求超过大小限制')
      内容 += 解码器.decode(数据.value, { stream: true })
    }
    return 内容 + 解码器.decode()
  } finally {
    if (计时器 !== undefined) clearTimeout(计时器)
    await 读取器.cancel()
    读取器.releaseLock()
  }
}
