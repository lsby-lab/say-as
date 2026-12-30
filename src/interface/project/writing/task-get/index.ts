import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { kysely插件 } from '../../../../global/plugin'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { 读取写作任务, 读取写作消息 } from '../../../../interface-logic/writing/writing-task-logic'
import { 写作任务Schema, 写作消息Schema } from '../../../../model/writing/task/writing-task-contract'

let 接口路径 = '/api/project/writing/task-get' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑
  .空逻辑()
  .绑定(检查登录)
  .绑定(
    接口逻辑.构造(
      [new JSON参数解析插件(z.object({ taskId: z.string().min(1) }).strict(), {}), kysely插件],
      async (参数, 逻辑附加参数) => {
        try {
          let 数据库 = 参数.kysely.获得句柄()
          let task = await 读取写作任务(数据库, 逻辑附加参数.userId, 参数.json.taskId)
          if (task === null) return new Left('没有找到这个写作任务')
          return new Right({ task, messages: await 读取写作消息(数据库, task.id) })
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
  new 常用接口返回器(z.string(), z.object({ task: 写作任务Schema, messages: z.array(写作消息Schema) }).strip()),
  { 浏览器支持: '纯前端' },
)
