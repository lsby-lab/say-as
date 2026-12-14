import { z } from 'zod-mcp'
import {
  文风中转JSON对象模式,
  文风中转操作,
  文风中转结果,
  解析文风中转JSON,
} from '../../src/model/style/style-relay-contract'
import { JSON响应, 读取受限文本 } from './relay-common'

let RPC请求模式 = z
  .object({
    jsonrpc: z.literal('2.0'),
    id: z.union([z.string().max(200), z.number().finite()]).optional(),
    method: z.string().min(1).max(100),
    params: 文风中转JSON对象模式.optional(),
  })
  .strict()

function RPC错误(id: string | number | null, code: number, message: string, status = 200): Response {
  return JSON响应({ jsonrpc: '2.0', id, error: { code, message } }, status)
}

export async function 处理MCP(请求: Request, 转发: (操作: 文风中转操作) => Promise<文风中转结果>): Promise<Response> {
  if (请求.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  let 接收 = 请求.headers.get('Accept') ?? ''
  if (接收.includes('application/json') === false || 接收.includes('text/event-stream') === false)
    return RPC错误(null, -32600, 'Accept 必须包含 application/json 和 text/event-stream', 406)
  if (请求.headers.get('Content-Type')?.split(';')[0]?.trim() !== 'application/json')
    return RPC错误(null, -32600, 'Content-Type 必须为 application/json', 415)
  let 请求协议 = 请求.headers.get('MCP-Protocol-Version')
  if (请求协议 !== null && ['2025-11-25', '2025-06-18', '2025-03-26'].includes(请求协议) === false)
    return RPC错误(null, -32600, '不支持的 MCP 协议版本', 400)
  let 内容 = await 读取受限文本(请求)
  let RPC: z.infer<typeof RPC请求模式>
  try {
    RPC = 解析文风中转JSON(内容, RPC请求模式)
  } catch {
    return RPC错误(null, -32700, 'JSON 无法解析或结构过于复杂', 400)
  }
  if (RPC.id === undefined) {
    if (RPC.method !== 'notifications/initialized' && RPC.method !== 'notifications/cancelled')
      return RPC错误(null, -32601, '不支持的通知', 400)
    return new Response(null, { status: 202 })
  }
  if (RPC.method === 'initialize') {
    let 参数 = z
      .object({ protocolVersion: z.string(), capabilities: 文风中转JSON对象模式, clientInfo: 文风中转JSON对象模式 })
      .passthrough()
      .safeParse(RPC.params)
    if (参数.success === false) return RPC错误(RPC.id, -32602, 'initialize 参数无效')
    let 支持版本 = ['2025-11-25', '2025-06-18', '2025-03-26']
    let protocolVersion =
      支持版本.includes(参数.data.protocolVersion) === true ? 参数.data.protocolVersion : '2025-06-18'
    return JSON响应({
      jsonrpc: '2.0',
      id: RPC.id,
      result: { protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'say-as', version: '1.0.0' } },
    })
  }
  if (RPC.method === 'ping') return JSON响应({ jsonrpc: '2.0', id: RPC.id, result: {} })
  if (RPC.method !== 'tools/list' && RPC.method !== 'tools/call') return RPC错误(RPC.id, -32601, '不支持的 MCP 方法')
  let 结果 = await 转发({ type: 'mcp', method: RPC.method, params: RPC.params ?? {} })
  switch (结果.type) {
    case 'error':
      return RPC错误(RPC.id, -32603, 结果.message)
    case 'tools':
      if (RPC.method !== 'tools/list') return RPC错误(RPC.id, -32603, '工作台返回的结果类型无效')
      return JSON响应({ jsonrpc: '2.0', id: RPC.id, result: { tools: 结果.tools } })
    case 'mcp':
      if (RPC.method !== 'tools/call') return RPC错误(RPC.id, -32603, '工作台返回的结果类型无效')
      return JSON响应({
        jsonrpc: '2.0',
        id: RPC.id,
        result: { content: 结果.content, ...(结果.isError === undefined ? {} : { isError: 结果.isError }) },
      })
  }
}
