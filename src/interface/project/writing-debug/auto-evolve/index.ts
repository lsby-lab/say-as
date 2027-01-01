import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { 执行自动演化循环 } from '../../../../interface-logic/writing/writing-auto-evolve'
import {
  保存自动演化系统提示词到存档,
  广播自动推演日志,
  记录自动演化参数到存档,
  追加操作快照到存档,
  追加评审会话到存档,
} from '../../../../interface-logic/writing/writing-debug-evolve-log'
import { 确保开发模式 } from '../../../../interface-logic/writing/writing-debug-logic'
import { 自动演化结果Schema, 自动演化请求Schema } from '../../../../model/writing/index'

let 接口路径 = '/api/project/writing-debug/auto-evolve' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑.空逻辑().绑定(
  接口逻辑.构造([new JSON参数解析插件(自动演化请求Schema, {})], async (参数) => {
    try {
      确保开发模式()
      await 记录自动演化参数到存档(参数.json)
      let 结果 = await 执行自动演化循环(参数.json, {
        保存操作快照: async (产出) => await 追加操作快照到存档({ taskId: 参数.json.taskId, ...产出 }),
        保存评审记录: async (记录) => {
          await 追加评审会话到存档(参数.json.taskId, 记录)
        },
        保存系统提示词: async (载荷) => {
          await 保存自动演化系统提示词到存档(参数.json.taskId, 载荷)
        },
        写实时日志: (文本) => {
          void 广播自动推演日志(参数.json.taskId, 文本)
        },
      })
      return new Right(结果)
    } catch (错误) {
      return new Left(错误 instanceof Error ? 错误.message : String(错误))
    }
  }),
)

export default new 接口(接口路径, 接口方法, 接口逻辑实现, new 常用接口返回器(z.string(), 自动演化结果Schema))
