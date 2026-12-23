import { JSON参数解析插件, WebSocket插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { 写作任务集线器 } from '../../../../interface-logic/writing/writing-task-logic'
import { 集线器监听器宿主 } from '../../../../model/hub/hub-model'
import { 写作任务Schema } from '../../../../model/writing/writing-task-contract'

let 接口路径 = '/api/project/writing/task-watch' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑
  .空逻辑()
  .绑定(检查登录)
  .绑定(
    接口逻辑.构造(
      [
        new JSON参数解析插件(z.object({}).strict(), {}),
        new WebSocket插件(z.object({ task: 写作任务Schema }).strict(), z.object({}).strict()),
      ],
      async (参数, 逻辑附加参数) => {
        let 宿主 = new 集线器监听器宿主()
        写作任务集线器.添加监听器(async ({ 用户id, 任务 }): Promise<void> => {
          if (用户id !== 逻辑附加参数.userId) return
          await 参数.ws操作?.发送ws信息({ task: 任务 }).catch(() => {})
        }, 宿主)
        await 参数.ws操作?.设置清理函数(async () => {
          宿主.解绑()
        })
        return new Right({})
      },
    ),
  )

export default new 接口(接口路径, 接口方法, 接口逻辑实现, new 常用接口返回器(z.literal('未登录'), z.object({}).strip()))
