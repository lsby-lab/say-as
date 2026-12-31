import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import {
  演化数组项Schema,
  迭代数组参数Schema,
  迭代调试数组,
} from '../../../../interface-logic/writing/writing-debug-logic'

let 接口路径 = '/api/project/writing-debug/iterate' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑.空逻辑().绑定(
  接口逻辑.构造([new JSON参数解析插件(迭代数组参数Schema, {})], async (参数) => {
    try {
      return new Right(await 迭代调试数组(参数.json))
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
      .object({
        snapshotId: z.string().nullable(),
        items: z.array(演化数组项Schema),
        text: z.string().nullable(),
        prompt: z.string(),
        rawReply: z.string(),
      })
      .strip(),
  ),
)
