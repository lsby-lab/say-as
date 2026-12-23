import { Kysely } from 'kysely'
import { 全局资源 } from '../../global/global'
import type { DB } from '../../types/db'

/** 写作任务在接口返回之后继续运行，因此如何访问数据库、如何判断任务是否还活着，取决于运行目标。 */
export type 写作任务运行环境 = {
  /** 供接口返回之后的后台代码使用；接口处理过程中直接使用自己的句柄。 */
  后台访问数据库: <T>(操作: (数据库: Kysely<DB>) => Promise<T>) => Promise<T>
  /** 在运行期间持有该任务的运行权，运行结束或进程消失时自动释放。 */
  持有运行权: (任务id: string, 运行: () => Promise<void>) => Promise<void>
  取运行中任务id: () => Promise<ReadonlySet<string>>
}

let 本进程任务 = new Set<string>()

let 当前环境: 写作任务运行环境 = {
  后台访问数据库: (操作) => 操作(全局资源.获得数据库().获得句柄()),
  持有运行权: async (任务id, 运行) => {
    本进程任务.add(任务id)
    try {
      await 运行()
    } finally {
      本进程任务.delete(任务id)
    }
  },
  取运行中任务id: async () => new Set(本进程任务),
}

export function 获得写作任务运行环境(): 写作任务运行环境 {
  return 当前环境
}

export function 设置写作任务运行环境(环境: 写作任务运行环境): void {
  当前环境 = 环境
}
