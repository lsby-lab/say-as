import { JSON参数解析插件, WebSocket插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { 确保开发模式, 调试写作集线器 } from '../../../../interface-logic/writing/writing-debug-logic'
import { 集线器监听器宿主 } from '../../../../model/hub/hub-model'
import { 写作动态Schema } from '../../../../model/writing/task/writing-task-contract'

let 接口路径 = '/api/project/writing-debug/watch' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑.空逻辑().绑定(
  接口逻辑.构造(
    [new JSON参数解析插件(z.object({}).strict(), {}), new WebSocket插件(写作动态Schema, z.object({}).strict())],
    async (参数) => {
      try {
        确保开发模式()
      } catch (错误) {
        return new Left(错误 instanceof Error ? 错误.message : String(错误))
      }
      let 宿主 = new 集线器监听器宿主()
      调试写作集线器.添加监听器(async ({ 动态 }): Promise<void> => {
        await 参数.ws操作?.发送ws信息(动态).catch(() => {})
      }, 宿主)
      await 参数.ws操作?.设置清理函数(async () => {
        宿主.解绑()
      })
      return new Right({})
    },
  ),
)

export default new 接口(接口路径, 接口方法, 接口逻辑实现, new 常用接口返回器(z.string(), z.object({}).strip()))
