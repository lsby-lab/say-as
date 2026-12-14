import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Left, Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { kysely插件 } from '../../../../global/plugin'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { 获取文风角色详情 } from '../../../../interface-logic/style/style-role-logic'
import { 文风角色摘要Schema, 示例池条目Schema } from '../../../../model/style/style-corpus'

let 接口路径 = '/api/project/style/role-detail' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑
  .空逻辑()
  .绑定(检查登录)
  .绑定(
    接口逻辑.构造(
      [new JSON参数解析插件(z.object({ roleId: z.string().min(1) }).strict(), {}), kysely插件],
      async (参数, 逻辑附加参数) => {
        let 详情 = await 获取文风角色详情(参数.kysely.获得句柄(), 逻辑附加参数.userId, 参数.json.roleId)
        if (详情 === null) return new Left('角色不存在' as const)
        return new Right({ role: 详情.角色, examples: 详情.示例列表 })
      },
    ),
  )

export default new 接口(
  接口路径,
  接口方法,
  接口逻辑实现,
  new 常用接口返回器(
    z.union([z.literal('未登录'), z.literal('角色不存在')]),
    z.object({ role: 文风角色摘要Schema, examples: z.array(示例池条目Schema) }).strip(),
  ),
  { 浏览器支持: '纯前端' },
)
