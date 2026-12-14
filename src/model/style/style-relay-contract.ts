import * as z from 'zod-mcp'

export let 文风中转JSON对象模式 = z.record(z.string(), z.json())

export let 文风中转协议版本 = 1 as const
export let 文风中转最大消息字节 = 8 * 1024 * 1024
export let 文风中转等待毫秒 = 60_000

/** 在 JSON/Zod 分配集合和校验错误之前限制复杂度，字符串内容不计入结构数量。 */
export function 解析文风中转JSON<T>(文本: string, 模式: z.ZodType<T>): T {
  let 字符串内 = false
  let 转义中 = false
  let 深度 = 0
  let 结构数 = 0
  for (let 字符 of 文本) {
    if (字符串内 === true) {
      if (转义中 === true) 转义中 = false
      else if (字符 === '\\') 转义中 = true
      else if (字符 === '"') 字符串内 = false
      continue
    }
    switch (字符) {
      case '"':
        字符串内 = true
        break
      case '{':
      case '[':
        深度 += 1
        结构数 += 1
        break
      case '}':
      case ']':
        深度 -= 1
        break
      case ',':
      case ':':
        结构数 += 1
        break
    }
    if (深度 > 32 || 结构数 > 16_384) throw new Error('中转 JSON 结构过于复杂，请拆分请求内容')
  }
  return 模式.parse(JSON.parse(文本))
}

export let 文风中转登记模式 = z
  .object({
    version: z.literal(1),
    id: z.string().uuid(),
    token: z.string().min(32).max(200),
    browserToken: z.string().regex(/^[a-f0-9]{64}$/u),
    expiresAt: z.number().int().positive(),
  })
  .strict()

export let 文风中转操作模式 = z.discriminatedUnion('type', [
  z
    .object({ type: z.literal('mcp'), method: z.enum(['tools/list', 'tools/call']), params: 文风中转JSON对象模式 })
    .strict(),
])

let 工具描述模式 = z
  .object({ name: z.string(), description: z.string().optional(), inputSchema: 文风中转JSON对象模式 })
  .strip()

export let 文风中转结果模式 = z.discriminatedUnion('type', [
  z.object({ type: z.literal('tools'), tools: z.array(工具描述模式) }).strict(),
  z
    .object({
      type: z.literal('mcp'),
      content: z.array(z.object({ type: z.literal('text'), text: z.string() }).strict()),
      isError: z.boolean().optional(),
    })
    .strict(),
  z.object({ type: z.literal('error'), message: z.string().max(2000) }).strict(),
])

export let 文风中转请求模式 = z
  .object({
    version: z.literal(1),
    type: z.literal('request'),
    id: z.string().uuid(),
    expiresAt: z.number().int().positive(),
    operation: 文风中转操作模式,
  })
  .strict()

export let 文风中转响应模式 = z
  .object({ version: z.literal(1), type: z.literal('response'), id: z.string().uuid(), result: 文风中转结果模式 })
  .strict()

export type 文风中转登记 = z.infer<typeof 文风中转登记模式>
export type 文风中转操作 = z.infer<typeof 文风中转操作模式>
export type 文风中转结果 = z.infer<typeof 文风中转结果模式>
