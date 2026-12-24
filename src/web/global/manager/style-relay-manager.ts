import { 项目标识 } from '../../../app/meta-info'
import { 获得环境变量 } from '../../../global/env/env'
import {
  文风中转响应模式,
  文风中转最大消息字节,
  文风中转等待毫秒,
  文风中转结果模式,
  文风中转请求模式,
} from '../../../model/style/style-relay-contract'
import { 使用纯前端数据库锁, 请求纯前端Worker } from './pure-frontend-client'
import {
  创建中转登记,
  删除本地中转登记,
  撤销中转登记,
  本地中转登记,
  获得中转地址,
  读取中转登记,
} from './style-relay-store'
import { 监听写作任务 } from './writing-task-manager'

let 连接: WebSocket | null = null
let 释放领导权: (() => void) | null = null
let 当前状态 = '尚未连接 AI'
let 状态监听 = new Set<() => void>()
let 重连计时器: number | null = null
let 重连次数 = 0
let 已初始化 = false
let 正在启用: Promise<void> | null = null
let 本页写作任务 = new Set<string>()

export function 可使用本地AI连接(): boolean {
  let 环境 = 获得环境变量()
  return 环境.BUILD_TARGET === 'pure-frontend' && 环境.LOCAL_MODE === true && 环境.MCP_RELAY_ENABLED === true
}

export function 取AI连接状态(): string {
  return 当前状态
}

export function 监听AI连接状态(处理: () => void): () => void {
  状态监听.add(处理)
  return (): void => {
    状态监听.delete(处理)
  }
}

function 设置状态(状态: string): void {
  当前状态 = 状态
  for (let 处理 of 状态监听) 处理()
}

function 离开前确认(事件: BeforeUnloadEvent): void {
  事件.preventDefault()
}

/** 写作由持有 AI 连接的页面运行，页面关闭或刷新会使它中断，因此离开前请浏览器向用户确认。 */
function 守护本页写作任务(): void {
  监听写作任务(
    ({ task: 任务 }): void => {
      if (任务.status !== '运行中') 本页写作任务.delete(任务.id)
      else if (释放领导权 !== null) 本页写作任务.add(任务.id)
      // 只在需要时监听，避免妨碍浏览器缓存页面
      if (本页写作任务.size > 0) window.addEventListener('beforeunload', 离开前确认)
      else window.removeEventListener('beforeunload', 离开前确认)
    },
    (): void => {},
  )
}

export function 初始化本地AI连接(): void {
  if (已初始化 === true || 可使用本地AI连接() === false) return
  已初始化 = true
  守护本页写作任务()
  let 恢复 = (): void => {
    if (读取中转登记() !== null && 释放领导权 === null) {
      void 启用本地AI连接().catch((错误: unknown): void =>
        设置状态(错误 instanceof Error ? 错误.message : String(错误)),
      )
    }
  }
  window.addEventListener('focus', 恢复)
  window.addEventListener('pageshow', 恢复)
  window.addEventListener('pagehide', 停止本地AI连接)
  window.addEventListener('storage', (): void => {
    let 登记 = 读取中转登记()
    if (登记 === null) 停止本地AI连接()
    for (let 处理 of 状态监听) 处理()
  })
  恢复()
}

export function 停止本地AI连接(): void {
  if (重连计时器 !== null) window.clearTimeout(重连计时器)
  重连计时器 = null
  let 原连接 = 连接
  连接 = null
  原连接?.close(1000, '工作台断开连接')
  释放领导权?.()
  释放领导权 = null
  设置状态('已断开，可重新连接')
}

export async function 撤销本地AI连接(): Promise<void> {
  let 登记 = 读取中转登记()
  if (登记 === null) return
  await 撤销中转登记(登记)
  停止本地AI连接()
  设置状态('连接已撤销，旧配置已失效')
}

export function 启用本地AI连接(): Promise<void> {
  if (正在启用 !== null) return 正在启用
  正在启用 = 取得连接领导权().finally((): void => {
    正在启用 = null
  })
  return 正在启用
}

async function 取得连接领导权(): Promise<void> {
  if (可使用本地AI连接() === false) throw new Error('当前部署未启用本地 AI 连接')
  if (释放领导权 !== null) return
  let 完成取得: (() => void) | null = null
  let 拒绝取得: ((错误: unknown) => void) | null = null
  let 已取得 = new Promise<void>((resolve, reject): void => {
    完成取得 = resolve
    拒绝取得 = reject
  })
  void navigator.locks
    .request(`${项目标识}-style-relay-leader`, { ifAvailable: true }, async (锁): Promise<void> => {
      if (锁 === null) {
        设置状态('另一个标签页正在连接 AI，请关闭该页面的连接后重试')
        完成取得?.()
        return
      }
      try {
        let 登记 = 读取中转登记()
        if (登记 !== null && 登记.origin !== 获得中转地址()) throw new Error('中转服务地址已变化，请先撤销原连接')
        if (登记 === null) 登记 = await 创建中转登记()
        let 保持 = new Promise<void>((resolve): void => {
          释放领导权 = resolve
        })
        重连次数 = 0
        建立连接(登记)
        完成取得?.()
        await 保持
      } catch (错误) {
        拒绝取得?.(错误)
        throw 错误
      }
    })
    .catch((错误: unknown): void => {
      拒绝取得?.(错误)
      停止本地AI连接()
      设置状态(错误 instanceof Error ? 错误.message : String(错误))
    })
  await 已取得
}

function 建立连接(登记: 本地中转登记): void {
  let 地址 = new URL(`/connections/${登记.id}/socket`, 登记.origin)
  地址.protocol = 地址.protocol === 'https:' ? 'wss:' : 'ws:'
  设置状态('正在连接 AI 中转')
  let 当前连接 = new WebSocket(地址, ['say-as-relay-v1', `auth.${登记.browserToken}`])
  连接 = 当前连接
  let 最近心跳 = Date.now()
  let 心跳计时器: number | null = null
  let 建立超时 = window.setTimeout((): void => 当前连接.close(), 15_000)
  当前连接.onopen = (): void => {
    window.clearTimeout(建立超时)
    if (连接 !== 当前连接) {
      当前连接.close()
      return
    }
    最近心跳 = Date.now()
    当前连接.send('ping')
    心跳计时器 = window.setInterval((): void => {
      if (连接 !== 当前连接 || 当前连接.readyState !== WebSocket.OPEN) return
      if (Date.now() - 最近心跳 > 60_000) {
        当前连接.close(4002, '中转心跳超时')
        return
      }
      当前连接.send('ping')
    }, 30_000)
    重连次数 = 0
    设置状态('已连接，本地智能体可以发起写作任务')
  }
  当前连接.onmessage = (事件: MessageEvent<unknown>): void => {
    if (连接 !== 当前连接) return
    if (事件.data === 'pong') {
      最近心跳 = Date.now()
      return
    }
    void 处理请求(当前连接, 事件.data).catch((错误: unknown): void => {
      if (连接 !== 当前连接) return
      设置状态(`AI 请求处理失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
      当前连接.close(1008, '无效的中转消息')
    })
  }
  当前连接.onclose = (事件: CloseEvent): void => {
    window.clearTimeout(建立超时)
    if (心跳计时器 !== null) window.clearInterval(心跳计时器)
    if (连接 !== 当前连接) return
    连接 = null
    if (事件.code === 4001) {
      删除本地中转登记()
      停止本地AI连接()
      设置状态('连接已过期或撤销，请重新连接 AI 并更新智能体配置')
      return
    }
    if (事件.code === 1008 || 重连次数 >= 5) {
      停止本地AI连接()
      设置状态('连接不可用，请检查网络；连接过期或已撤销时请重置配置')
      return
    }
    设置状态('连接已断开，正在重连')
    重连次数 += 1
    重连计时器 = window.setTimeout((): void => 建立连接(登记), Math.min(1000 * 2 ** 重连次数, 30_000))
  }
}

async function 处理请求(当前连接: WebSocket, 数据: unknown): Promise<void> {
  if (typeof 数据 !== 'string' || new TextEncoder().encode(数据).byteLength > 文风中转最大消息字节) {
    throw new Error('中转消息格式或大小不符合约定')
  }
  let 请求 = 文风中转请求模式.parse(JSON.parse(数据))
  let 截止时间 = 请求.expiresAt - 1000
  let 时钟正确 = 请求.expiresAt <= Date.now() + 文风中转等待毫秒 + 5000
  let 结果 = await 使用纯前端数据库锁(async (): Promise<object> => {
    if (时钟正确 === false || 连接 !== 当前连接 || 当前连接.readyState !== WebSocket.OPEN || Date.now() >= 截止时间) {
      return { status: 'success', data: { type: 'error', message: '连接已断开、等待超时或系统时间不准，操作未执行' } }
    }
    return 请求纯前端Worker({ command: 'style-relay', operation: 请求.operation, expiresAt: 请求.expiresAt })
  })
  let 包装 = 文风中转结果模式.parse(
    'status' in 结果 && 结果.status === 'success' && 'data' in 结果
      ? 结果.data
      : { type: 'error', message: '本地工作区执行失败，请检查页面连接和本地模式配置' },
  )
  if (连接 !== 当前连接 || 当前连接.readyState !== WebSocket.OPEN) return
  let 响应 = JSON.stringify(文风中转响应模式.parse({ version: 1, type: 'response', id: 请求.id, result: 包装 }))
  if (new TextEncoder().encode(响应).byteLength > 文风中转最大消息字节) {
    当前连接.send(
      JSON.stringify({
        version: 1,
        type: 'response',
        id: 请求.id,
        result: { type: 'error', message: '返回内容过大，请缩短写作内容' },
      }),
    )
    return
  }
  当前连接.send(响应)
}
