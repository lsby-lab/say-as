import { 获得环境变量 } from '../../../global/env/env'
import { 写作任务Schema, type 写作任务 } from '../../../model/writing/writing-task-contract'
import { 写作任务频道名 } from '../../offline/offline-protocol'
import { API管理器 } from './api-manager'

type 任务监听器 = (任务: 写作任务) => void

let 任务监听 = new Set<任务监听器>()
let 重连监听 = new Set<() => void>()
let 已初始化 = false
let 重连间隔毫秒 = 3000

function 收到任务(任务: 写作任务): void {
  for (let 监听 of [...任务监听]) 监听(任务)
}

/** 接收写作任务的实时进度：纯前端由 Worker 经同源频道送来，其他目标使用 WebSocket。 */
function 初始化写作任务通道(): void {
  if (已初始化 === true) return
  已初始化 = true
  if (获得环境变量().BUILD_TARGET === 'pure-frontend') {
    let 频道 = new BroadcastChannel(写作任务频道名)
    频道.onmessage = (事件: MessageEvent<unknown>): void => 收到任务(写作任务Schema.parse(事件.data))
    return
  }
  void 连接任务WS(false)
}

async function 连接任务WS(是重连: boolean): Promise<void> {
  let 已安排重连 = false
  let 安排重连 = (): void => {
    if (已安排重连 === true) return
    已安排重连 = true
    window.setTimeout((): void => void 连接任务WS(true), 重连间隔毫秒)
  }
  let 结果 = await API管理器.请求postJson(
    '/api/project/writing/task-watch',
    {},
    async (数据): Promise<void> => 收到任务(数据.task),
    undefined,
    async (): Promise<void> => 安排重连(),
  )
  if (结果.status !== 'success') {
    安排重连()
    return
  }
  // 断线期间的变化不会补发，由监听方重新读取
  if (是重连 === true) for (let 监听 of [...重连监听]) 监听()
}

export function 监听写作任务(监听: 任务监听器, 重连后: () => void): () => void {
  初始化写作任务通道()
  任务监听.add(监听)
  重连监听.add(重连后)
  return (): void => {
    任务监听.delete(监听)
    重连监听.delete(重连后)
  }
}
