import * as z from 'zod-mcp'
import { 全局资源 } from '../../global/global'
import { 默认抽样数量 } from '../../model/style/style-corpus'
import { 按角色名抽取文风提示 } from './style-corpus-logic'
import { 列出文风角色 } from './style-role-logic'

export type 文风MCP工具结果 = { content: { type: 'text'; text: string }[]; isError?: boolean }

export type 文风MCP工具定义 = { name: string; description: string; inputSchema: Record<string, unknown> }

let 列出角色参数模式 = z.object({}).strict()
let 抽取例句参数模式 = z
  .object({
    role_name: z.string().trim().min(1).describe('要模仿的角色名称，支持模糊匹配。'),
    count: z.number().int().min(1).max(60).optional().describe(`抽取的参考例句数量，默认 ${默认抽样数量} 条。`),
  })
  .strict()

function 转换JSONSchema(模式: z.ZodTypeAny): Record<string, unknown> {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return 副本
}

export function 获得文风MCP工具定义列表(): 文风MCP工具定义[] {
  return [
    {
      name: 'list_style_roles',
      description:
        '列出当前所有可用的文风角色及其说明与示例池数量。在用户要求“以某人的风格写作”但尚未确认精确角色名时先调用此工具。',
      inputSchema: 转换JSONSchema(列出角色参数模式),
    },
    {
      name: 'get_style_examples',
      description:
        '从指定文风角色的示例池中随机抽取参考例句，返回风格模仿提示词。当用户要求以特定角色/作者风格撰写内容时调用。',
      inputSchema: 转换JSONSchema(抽取例句参数模式),
    },
  ]
}

export async function 执行文风MCP工具(
  用户id: string,
  工具名: string,
  原始参数: Record<string, unknown>,
): Promise<文风MCP工具结果> {
  let 数据库 = 全局资源.获得数据库().获得句柄()

  try {
    if (工具名 === 'list_style_roles') {
      列出角色参数模式.parse(原始参数)
      let 角色列表 = await 列出文风角色(数据库, 用户id)
      if (角色列表.length === 0) {
        return { content: [{ type: 'text', text: '当前没有任何文风角色，请先在网页端创建角色并添加例句。' }] }
      }
      let 行 = 角色列表.map((角色): string => {
        return `- ${角色.name}（可用例句 ${角色.enabledCount} 条）- ${角色.description}`
      })
      return { content: [{ type: 'text', text: `当前可用文风角色：\n${行.join('\n')}` }] }
    }

    if (工具名 === 'get_style_examples') {
      let 参数 = 抽取例句参数模式.parse(原始参数)
      let 结果 = await 按角色名抽取文风提示(数据库, 用户id, {
        roleName: 参数.role_name,
        count: 参数.count ?? 默认抽样数量,
      })
      if (结果.找到 === false) {
        let 提示 =
          结果.可用角色列表.length > 0
            ? `未找到角色「${参数.role_name}」。当前可用角色有：${结果.可用角色列表.join('、')}`
            : `未找到角色「${参数.role_name}」，且当前还没有创建任何角色。`
        return { content: [{ type: 'text', text: 提示 }], isError: true }
      }
      return { content: [{ type: 'text', text: 结果.提示词 }] }
    }

    return { content: [{ type: 'text', text: `未知的 MCP 工具：${工具名}` }], isError: true }
  } catch (错误) {
    let 消息 = 错误 instanceof Error ? 错误.message : String(错误)
    return { content: [{ type: 'text', text: `执行失败：${消息}` }], isError: true }
  }
}
