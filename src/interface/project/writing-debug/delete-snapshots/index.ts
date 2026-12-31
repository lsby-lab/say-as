import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { 删除调试快照 } from '../../../../interface-logic/writing/writing-debug-logic'

let 接口路径 = '/api/project/writing-debug/delete-snapshots' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑.空逻辑().绑定(
  接口逻辑.构造(
    [
      new JSON参数解析插件(
        z.object({ taskId: z.string().min(1), snapshotIds: z.array(z.string().min(1)).min(1) }).strict(),
        {},
      ),
    ],
    async (参数) => {
      try {
        await 删除调试快照(参数.json.taskId, 参数.json.snapshotIds)
        return new Right({ deleted: true })
      } catch (错误) {
        return new Left(错误 instanceof Error ? 错误.message : String(错误))
      }
    },
  ),
)

export default new 接口(
  接口路径,
  接口方法,
  接口逻辑实现,
  new 常用接口返回器(z.string(), z.object({ deleted: z.boolean() }).strip()),
)
