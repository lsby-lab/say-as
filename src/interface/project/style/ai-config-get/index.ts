import { JSON参数解析插件, 常用接口返回器, 接口, 接口逻辑 } from '@lsby/net-core'
import { Right } from '@lsby/ts-fp-data'
import { z } from 'zod'
import { kysely插件 } from '../../../../global/plugin'
import { 检查登录 } from '../../../../interface-logic/check/check-login-jwt'
import { 读取AI模型配置 } from '../../../../interface-logic/style/style-role-logic'
import { AI模型配置Schema } from '../../../../model/style/style-role-contract'

let 接口路径 = '/api/project/style/ai-config-get' as const
let 接口方法 = 'post' as const

let 接口逻辑实现 = 接口逻辑
  .空逻辑()
  .绑定(检查登录)
  .绑定(
    接口逻辑.构造([new JSON参数解析插件(z.object({}).strict(), {}), kysely插件], async (参数, 逻辑附加参数) => {
      let config = await 读取AI模型配置(参数.kysely.获得句柄(), 逻辑附加参数.userId)
      return new Right({ config })
    }),
  )

export default new 接口(
  接口路径,
  接口方法,
  接口逻辑实现,
  new 常用接口返回器(z.literal('未登录'), z.object({ config: AI模型配置Schema.nullable() }).strip()),
  { 浏览器支持: '纯前端' },
)
