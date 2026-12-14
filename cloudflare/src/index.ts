import { z } from 'zod-mcp'
import { JSON响应, 哈希, 读取允许来源, type 中转环境 } from './relay-common'
export { SayAsRelay } from './relay-object'

function 附加跨域头(响应: Response, 来源: string | null): Response {
  if (响应.status === 101) return 响应
  let 新响应 = new Response(响应.body, 响应)
  if (来源 !== null) {
    新响应.headers.set('Access-Control-Allow-Origin', 来源)
    新响应.headers.set('Vary', 'Origin')
  }
  新响应.headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
  新响应.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept, MCP-Protocol-Version')
  新响应.headers.set('Access-Control-Max-Age', '600')
  新响应.headers.set('Cache-Control', 'no-store')
  新响应.headers.set('X-Content-Type-Options', 'nosniff')
  return 新响应
}

export default {
  async fetch(请求: Request, 环境: 中转环境): Promise<Response> {
    try {
      let 解析地址 = new URL(请求.url)
      let 来源 = 请求.headers.get('Origin')
      let 允许来源 = 读取允许来源(环境)
      z.string().min(32).parse(环境.RELAY_ADMIN_TOKEN)
      if (来源 !== null && 允许来源.includes(来源) === false) return JSON响应({ error: '请求来源未授权' }, 403)
      let 路径 = 解析地址.pathname
      if (请求.method === 'OPTIONS') return 附加跨域头(new Response(null, { status: 204 }), 来源)
      if (路径 === '/health' && 请求.method === 'GET') return 附加跨域头(JSON响应({ version: 1, status: 'ok' }), 来源)
      if ((路径 === '/connections' || 路径.endsWith('/socket')) && 来源 === null)
        return JSON响应({ error: '浏览器连接需要有效的 Origin' }, 403)
      let 本地请求 = ['localhost', '127.0.0.1'].includes(解析地址.hostname)
      let IP = 请求.headers.get('CF-Connecting-IP') ?? (本地请求 === true ? '127.0.0.1' : null)
      if (IP === null) return 附加跨域头(JSON响应({ error: '无法识别请求来源' }, 400), 来源)
      let 注册请求 = 路径 === '/connections' && 请求.method === 'POST'
      let 限速器 = 注册请求 === true ? 环境.REGISTRATION_LIMIT : 环境.REQUEST_LIMIT
      let 限速 = await 限速器.limit({ key: await 哈希(IP) })
      if (限速.success === false) return 附加跨域头(JSON响应({ error: '请求过于频繁，请稍后再试' }, 429), 来源)
      let 响应 = await 环境.RELAY.getByName('relay-v1').fetch(请求)
      return 附加跨域头(响应, 来源)
    } catch {
      return 附加跨域头(JSON响应({ error: '中转请求或服务配置无效' }, 400), 请求.headers.get('Origin'))
    }
  },
} satisfies ExportedHandler<中转环境>
