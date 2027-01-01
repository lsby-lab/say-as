import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { 读取调试任务 } from '../../../../interface-logic/writing/writing-debug-logic'
import { 调试元信息Schema } from '../../../../interface-logic/writing/writing-debug-store'
import { 写作任务Schema, 写作消息Schema } from '../../../../model/writing/task/writing-task-contract'

let 接口路径 = '/api/project/writing-debug/get' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑.空逻辑().绑定(
  接口逻辑.构造([new JSON参数解析插件(z.object({ taskId: z.string().min(1) }).strict(), {})], async (参数) => {
    try {
      let 结果 = await 读取调试任务(参数.json.taskId)
      if (结果 === null) return new Left('没有找到这个调试任务')
      return new Right(结果)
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
    z.object({ task: 写作任务Schema, messages: z.array(写作消息Schema), meta: 调试元信息Schema.nullable() }).strip(),
  ),
)
