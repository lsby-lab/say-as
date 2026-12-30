import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import {
  列出调试任务,
  列出调试理论选项,
  获得调试AI列表,
  调试AI列表项Schema,
  调试理论列表Schema,
} from '../../../../interface-logic/writing/writing-debug-logic'
import { 写作任务摘要Schema } from '../../../../model/writing/task/writing-task-contract'

let 接口路径 = '/api/project/writing-debug/list' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑.空逻辑().绑定(
  接口逻辑.构造([new JSON参数解析插件(z.object({}).strict(), {})], async () => {
    try {
      return new Right({ tasks: await 列出调试任务(), theories: 列出调试理论选项(), ais: 获得调试AI列表() })
    } catch (错误) {
      return new Left(错误 instanceof Error ? 错误.message : String(错误))
    }
  }),
)

export default new 接口(
  接口路径,
  接口方法,
  接口逻辑实现,
  new 常用接口返回器(
    z.string(),
    z
      .object({ tasks: z.array(写作任务摘要Schema), theories: 调试理论列表Schema, ais: z.array(调试AI列表项Schema) })
      .strip(),
  ),
)
