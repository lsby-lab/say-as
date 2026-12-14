import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { kysely插件 } from '../../../../global/plugin'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { AI生成示例 } from '../../../../interface-logic/style/style-corpus-logic'

let 接口路径 = '/api/project/style/example-ai-generate' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑
  .空逻辑()
  .绑定(检查登录)
  .绑定(
    接口逻辑.构造(
      [
        new JSON参数解析插件(
          z
            .object({
              roleId: z.string().min(1),
              existingInputs: z.array(z.string()),
              count: z.number().int().min(1).max(30),
            })
            .strict(),
          {},
        ),
        kysely插件,
      ],
      async (参数, 逻辑附加参数) => {
        try {
          let 结果 = await AI生成示例(参数.kysely.获得句柄(), 逻辑附加参数.userId, 参数.json)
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
  new 常用接口返回器(z.string(), z.object({ sentences: z.array(z.string()), lensSummary: z.string() }).strip()),
  { 浏览器支持: '纯前端' },
)
