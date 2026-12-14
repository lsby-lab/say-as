import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { 测试AI模型连接 } from '../../../../interface-logic/style/style-role-logic'

let 接口路径 = '/api/project/style/ai-config-test' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑
  .空逻辑()
  .绑定(检查登录)
  .绑定(
    接口逻辑.构造(
      [
        new JSON参数解析插件(
          z.object({ baseUrl: z.string().trim(), apiKey: z.string().trim(), modelName: z.string().trim() }).strict(),
          {},
        ),
      ],
      async (参数) => {
        try {
          let 结果 = await 测试AI模型连接(参数.json)
          return new Right(结果)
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
  new 常用接口返回器(z.string(), z.object({ 成功: z.boolean(), 消息: z.string() }).strip()),
  { 浏览器支持: '纯前端' },
)
