/// <reference lib="webworker" />

import { 全局资源 } from '../../global/global'
import { 设置写作任务运行环境 } from '../../interface-logic/writing/writing-task-environment'
import { 写作任务集线器 } from '../../interface-logic/writing/writing-task-logic'
import { 集线器监听器宿主 } from '../../model/hub/hub-model'
import { 写作任务锁前缀, 写作任务频道名, 纯前端数据库锁名 } from '../offline/offline-protocol'

let 广播宿主 = new 集线器监听器宿主()

/**
 * 让写作任务能在浏览器 Worker 中跨接口调用持续运行：
 * 后台写库自行排队取得数据库锁，任务存活由 Web Locks 判断，进度经广播频道送到全部标签页。
 */
export function 接入浏览器写作任务(槽已被切换: () => Promise<boolean>): void {
  设置写作任务运行环境({
    后台访问数据库: async (操作) =>
      await navigator.locks.request(纯前端数据库锁名, { mode: 'exclusive' }, async () => {
        if ((await 槽已被切换()) === true) throw new Error('本地数据库已切换到其他版本')
        return await 操作(全局资源.获得数据库().获得句柄())
      }),
    持有运行权: async (任务id, 运行) => {
      await navigator.locks.request(`${写作任务锁前缀}${任务id}`, { mode: 'exclusive' }, 运行)
    },
    取运行中任务id: async () => {
      let 状态 = await navigator.locks.query()
      return new Set(
        (状态.held ?? [])
          .map((锁) => 锁.name ?? '')
          .filter((名称) => 名称.startsWith(写作任务锁前缀))
          .map((名称) => 名称.slice(写作任务锁前缀.length)),
      )
    },
  })
  let 频道 = new BroadcastChannel(写作任务频道名)
  写作任务集线器.添加监听器(async ({ 任务 }): Promise<void> => 频道.postMessage(任务), 广播宿主)
}
