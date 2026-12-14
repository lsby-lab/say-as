import { z } from 'zod-mcp'
import { 解析文风中转JSON } from '../../src/model/style/style-relay-contract'
import {
  JSON响应,
  哈希,
  登记保存期限,
  登记模式,
  读取Bearer,
  读取受限文本,
  随机令牌,
  type 中转环境,
  type 登记,
} from './relay-common'

export abstract class 文风中转登记管理器 {
  public constructor(
    protected 上下文: DurableObjectState,
    protected 环境: 中转环境,
  ) {}

  protected abstract 结束等待(socket: WebSocket): void

  protected async 创建登记(请求: Request): Promise<Response> {
    let 正文 = await 读取受限文本(请求, 1024)
    解析文风中转JSON(正文, z.object({ version: z.literal(1) }).strict())
    let id = crypto.randomUUID()
    let token = `say_as_relay_${id}_${随机令牌()}`
    let browserToken = 随机令牌()
    let tokenHash = await 哈希(token)
    let browserTokenHash = await 哈希(browserToken)
    return this.上下文.blockConcurrencyWhile(async (): Promise<Response> => {
      let 登记表 = await this.上下文.storage.list<登记>({ prefix: 'connection:', limit: 1001 })
      if (登记表.size >= 1000) return JSON响应({ error: '中转连接数量已达上限，请稍后再试' }, 503)
      let expiresAt = Date.now() + 10 * 60 * 1000
      await this.上下文.storage.put(`connection:${id}`, { id, tokenHash, browserTokenHash, expiresAt } satisfies 登记)
      await this.安排清理(expiresAt)
      return JSON响应({ version: 1, id, token, browserToken, expiresAt }, 201)
    })
  }

  /** 调用方在 blockConcurrencyWhile 内使用，读后续期和撤销不能交错。 */
  protected async 读取登记数据(id: string): Promise<登记 | null> {
    let 数据 = await this.上下文.storage.get(`connection:${id}`)
    if (数据 === undefined) return null
    let 记录 = 登记模式.parse(数据)
    if (记录.expiresAt <= Date.now()) {
      if (this.上下文.getWebSockets(id).length > 0) {
        记录.expiresAt = Date.now() + 登记保存期限
        await this.上下文.storage.put(`connection:${id}`, 记录)
        await this.安排清理(记录.expiresAt)
      } else {
        await this.删除登记(id)
        return null
      }
    }
    return 记录
  }

  protected async 读取登记(id: string): Promise<登记 | null> {
    return this.上下文.blockConcurrencyWhile((): Promise<登记 | null> => this.读取登记数据(id))
  }

  protected async 令牌匹配(令牌: string | null, 期望哈希: string): Promise<boolean> {
    return 令牌 !== null && 令牌.length <= 200 && (await 哈希(令牌)) === 期望哈希
  }

  protected 未授权(): Response {
    let 响应 = JSON响应({ error: '访问令牌无效' }, 401)
    响应.headers.set('WWW-Authenticate', 'Bearer realm="say-as-relay"')
    return 响应
  }

  protected async 删除登记(id: string): Promise<void> {
    for (let socket of this.上下文.getWebSockets(id)) {
      this.结束等待(socket)
      socket.close(4001, '连接已撤销或已过期')
    }
    await this.上下文.storage.delete(`connection:${id}`)
    if ((await this.上下文.storage.list({ prefix: 'connection:', limit: 1 })).size === 0) {
      await this.上下文.storage.deleteAlarm()
      await this.上下文.storage.deleteAll()
    }
  }

  protected async 安排清理(截止时间: number): Promise<void> {
    let 当前 = await this.上下文.storage.getAlarm()
    if (当前 === null || 当前 > 截止时间) await this.上下文.storage.setAlarm(截止时间)
  }

  public async alarm(): Promise<void> {
    await this.上下文.blockConcurrencyWhile(async (): Promise<void> => {
      let 记录表 = await this.上下文.storage.list<登记>({ prefix: 'connection:', limit: 1001 })
      let 下次: number | null = null
      for (let 数据 of 记录表.values()) {
        let 记录 = await this.读取登记数据(登记模式.parse(数据).id)
        if (记录 === null) continue
        下次 = 下次 === null ? 记录.expiresAt : Math.min(下次, 记录.expiresAt)
      }
      if (下次 === null) {
        await this.上下文.storage.deleteAlarm()
        await this.上下文.storage.deleteAll()
      } else await this.上下文.storage.setAlarm(下次)
    })
  }

  protected async 管理清理(请求: Request, 路径: string): Promise<Response> {
    if ((await this.令牌匹配(读取Bearer(请求), await 哈希(this.环境.RELAY_ADMIN_TOKEN))) === false) return this.未授权()
    if (请求.method !== 'DELETE') return new Response(null, { status: 405 })
    return this.上下文.blockConcurrencyWhile(async (): Promise<Response> => {
      if (路径 === '/admin/connections') {
        for (let socket of this.上下文.getWebSockets()) {
          this.结束等待(socket)
          socket.close(4001, '管理员已撤销连接')
        }
        await this.上下文.storage.deleteAlarm()
        await this.上下文.storage.deleteAll()
        return new Response(null, { status: 204 })
      }
      let id = z.string().uuid().safeParse(路径.slice('/admin/connections/'.length))
      if (id.success === false) return JSON响应({ error: '连接标识无效' }, 400)
      await this.删除登记(id.data)
      return new Response(null, { status: 204 })
    })
  }
}
