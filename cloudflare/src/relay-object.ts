import { z } from 'zod-mcp'
import {
  文风中转响应模式,
  文风中转操作,
  文风中转最大消息字节,
  文风中转等待毫秒,
  文风中转结果,
  解析文风中转JSON,
} from '../../src/model/style/style-relay-contract'
import { JSON响应, 哈希, 登记保存期限, 读取Bearer, type 中转环境, type 登记 } from './relay-common'
import { 处理MCP } from './relay-mcp'
import { 文风中转登记管理器 } from './relay-registry'

type 等待请求 = { socket: WebSocket; resolve: (结果: 文风中转结果) => void }
let 消息计数模式 = z.object({ start: z.number(), count: z.number(), connectedAt: z.number() }).strict()

/** 所有连接共用一个固定对象，登记总量有界，不为匿名请求创建新对象。 */
export class SayAsRelay extends 文风中转登记管理器 {
  private 等待 = new Map<string, 等待请求>()

  private HTTP处理中 = false

  public constructor(上下文: DurableObjectState, 环境: 中转环境) {
    super(上下文, 环境)
  }

  public async fetch(请求: Request): Promise<Response> {
    let 路径 = new URL(请求.url).pathname
    if (路径 === '/connections' && 请求.method === 'POST')
      return this.运行受限HTTP((): Promise<Response> => this.创建登记(请求))
    if (路径.startsWith('/admin/connections') === true) return this.管理清理(请求, 路径)
    let 匹配 = /^\/connections\/([a-f0-9-]{36})(?:\/(socket|mcp))?$/u.exec(路径)
    if (匹配 === null) return JSON响应({ error: '未找到入口' }, 404)
    let id = z.string().uuid().parse(匹配[1])
    let 记录 = await this.读取登记(id)
    if (记录 === null) return JSON响应({ error: '连接已过期或已撤销，请在工作台重新连接 AI' }, 410)
    let 入口 = 匹配[2]
    if (入口 === 'socket') return this.连接浏览器(请求, 记录)
    if (入口 === 'mcp') {
      if ((await this.令牌匹配(读取Bearer(请求), 记录.tokenHash)) === false) return this.未授权()
      return this.运行受限HTTP(
        (): Promise<Response> =>
          处理MCP(请求, (操作): Promise<文风中转结果> => this.转发(记录.id, 记录.tokenHash, 操作)),
      )
    }
    if ((await this.令牌匹配(读取Bearer(请求), 记录.browserTokenHash)) === false) return this.未授权()
    if (请求.method === 'DELETE') {
      return this.上下文.blockConcurrencyWhile(async (): Promise<Response> => {
        let 当前 = await this.读取登记数据(id)
        if (当前 === null || 当前.browserTokenHash !== 记录.browserTokenHash) return this.未授权()
        await this.删除登记(id)
        return new Response(null, { status: 204 })
      })
    }
    if (请求.method === 'GET') return JSON响应({ version: 1, id, expiresAt: 记录.expiresAt })
    return new Response(null, { status: 405, headers: { Allow: 'GET, DELETE' } })
  }

  private async 运行受限HTTP(操作: () => Promise<Response>): Promise<Response> {
    if (this.HTTP处理中 === true) return JSON响应({ error: '中转正在处理其他请求，请稍后重试' }, 429)
    this.HTTP处理中 = true
    try {
      return await 操作()
    } finally {
      this.HTTP处理中 = false
    }
  }

  private async 连接浏览器(请求: Request, 记录: 登记): Promise<Response> {
    if (请求.method !== 'GET' || 请求.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return JSON响应({ error: '需要 WebSocket 连接' }, 400)
    let 协议 =
      请求.headers
        .get('Sec-WebSocket-Protocol')
        ?.split(',')
        .map((值): string => 值.trim()) ?? []
    let 认证协议 = 协议.find((值): boolean => 值.startsWith('auth.'))
    if (协议.includes('say-as-relay-v1') === false || 认证协议 === undefined)
      return JSON响应({ error: '中转协议版本或认证信息无效' }, 400)
    let 已算哈希 = await 哈希(认证协议.slice(5))
    return this.上下文.blockConcurrencyWhile(async (): Promise<Response> => {
      let 当前 = await this.读取登记数据(记录.id)
      if (当前 === null || 当前.browserTokenHash !== 已算哈希) return this.未授权()
      for (let 已有连接 of this.上下文.getWebSockets(当前.id)) {
        let 计数 = 消息计数模式.parse(已有连接.deserializeAttachment())
        let 最近心跳 = this.上下文.getWebSocketAutoResponseTimestamp(已有连接)?.getTime() ?? 计数.connectedAt
        if (Date.now() - 最近心跳 <= 90_000)
          return JSON响应({ error: '已有工作台接收 AI 操作，请在原页面断开后重试' }, 409)
        this.结束等待(已有连接)
        已有连接.close(4002, '连接心跳超时')
      }
      let 配对 = new WebSocketPair()
      let 客户端 = 配对[0]
      let 服务端 = 配对[1]
      this.上下文.acceptWebSocket(服务端, [记录.id])
      服务端.serializeAttachment({ start: Date.now(), count: 0, connectedAt: Date.now() })
      this.上下文.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
      当前.expiresAt = Date.now() + 登记保存期限
      await this.上下文.storage.put(`connection:${当前.id}`, 当前)
      await this.安排清理(当前.expiresAt)
      return new Response(null, {
        status: 101,
        webSocket: 客户端,
        headers: { 'Sec-WebSocket-Protocol': 'say-as-relay-v1' },
      })
    })
  }

  private async 转发(id: string, 期望令牌哈希: string, 操作: 文风中转操作): Promise<文风中转结果> {
    let 结果 = await this.上下文.blockConcurrencyWhile(async (): Promise<{ 等待: Promise<文风中转结果> }> => {
      let 当前 = await this.读取登记数据(id)
      if (当前 === null || 当前.tokenHash !== 期望令牌哈希)
        return { 等待: Promise.resolve({ type: 'error', message: '连接已撤销或已过期' }) }
      return { 等待: this.发送操作(id, 操作) }
    })
    return 结果.等待
  }

  private 发送操作(id: string, 操作: 文风中转操作): Promise<文风中转结果> {
    let socket = this.上下文.getWebSockets(id)[0]
    if (socket === undefined)
      return Promise.resolve({ type: 'error', message: '工作台未连接，请打开原浏览器中的工作台' })
    if (this.等待.size >= 1)
      return Promise.resolve({ type: 'error', message: '工作台正在处理其他请求，请等待完成后再操作' })
    let 请求id = crypto.randomUUID()
    let 消息 = JSON.stringify({
      version: 1,
      type: 'request',
      id: 请求id,
      expiresAt: Date.now() + 文风中转等待毫秒,
      operation: 操作,
    })
    if (new TextEncoder().encode(消息).byteLength > 文风中转最大消息字节)
      return Promise.resolve({ type: 'error', message: '请求超过 8 MiB 限制，请减小操作内容' })
    return new Promise((resolve): void => {
      let 计时器 = setTimeout((): void => {
        this.等待.delete(请求id)
        resolve({ type: 'error', message: '工作台操作超时，执行结果未知；请检查工作区，不要直接重复提交修改' })
      }, 文风中转等待毫秒)
      this.等待.set(请求id, {
        socket,
        resolve: (结果): void => {
          clearTimeout(计时器)
          this.等待.delete(请求id)
          resolve(结果)
        },
      })
      try {
        socket.send(消息)
      } catch {
        this.等待.get(请求id)?.resolve({ type: 'error', message: '工作台连接中断，执行结果未知；请检查工作区' })
      }
    })
  }

  public webSocketMessage(socket: WebSocket, 消息: string | ArrayBuffer): void {
    let 计数 = 消息计数模式.parse(socket.deserializeAttachment())
    if (Date.now() - 计数.start >= 60_000) 计数 = { ...计数, start: Date.now(), count: 0 }
    计数.count += 1
    socket.serializeAttachment(计数)
    if (计数.count > 120) {
      socket.close(1008, '消息过于频繁')
      this.结束等待(socket)
      return
    }
    if (typeof 消息 !== 'string' || new TextEncoder().encode(消息).byteLength > 文风中转最大消息字节) {
      socket.close(1009, '响应超过大小限制')
      this.结束等待(socket)
      return
    }
    try {
      let 响应 = 解析文风中转JSON(消息, 文风中转响应模式)
      let 等待项 = this.等待.get(响应.id)
      if (等待项?.socket === socket) 等待项.resolve(响应.result)
    } catch {
      socket.close(1008, '中转响应格式无效')
      this.结束等待(socket)
    }
  }

  protected override 结束等待(socket: WebSocket): void {
    for (let 项 of this.等待.values())
      if (项.socket === socket) 项.resolve({ type: 'error', message: '工作台连接中断，执行结果未知；请检查工作区' })
  }

  public webSocketClose(socket: WebSocket, code: number): void {
    this.结束等待(socket)
    if (code !== 1006) socket.close()
  }

  public webSocketError(socket: WebSocket): void {
    this.结束等待(socket)
    socket.close(1011, '工作台连接异常')
  }
}
