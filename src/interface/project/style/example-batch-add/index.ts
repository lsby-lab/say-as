import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { kysely插件 } from '../../../../global/plugin'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { 批量添加示例 } from '../../../../interface-logic/style/style-role-logic'
import { 例句来源类型Schema } from '../../../../model/style/style-corpus'

let 接口路径 = '/api/project/style/example-batch-add' as const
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
              items: z.array(z.object({ content: z.string().trim().min(1), sourceType: 例句来源类型Schema }).strict()),
            })
            .strict(),
          {},
        ),
        kysely插件,
      ],
      async (参数, 逻辑附加参数) => {
        try {
          let 结果 = await 批量添加示例(参数.kysely.获得句柄(), 逻辑附加参数.userId, 参数.json)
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
  new 常用接口返回器(z.string(), z.object({ 新增数量: z.number().int().min(0) }).strip()),
  { 浏览器支持: '纯前端' },
)
