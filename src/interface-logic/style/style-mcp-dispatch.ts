import { 文风中转JSON对象模式, 文风中转操作, 文风中转结果 } from '../../model/style/style-relay-contract'
import { 执行写作MCP工具, 获得写作MCP工具定义列表 } from '../writing/writing-mcp-tools'

export async function 执行浏览器文风MCP请求(用户id: string, 操作: 文风中转操作): Promise<文风中转结果> {
  switch (操作.method) {
    case 'tools/list': {
      let 工具列表 = 获得写作MCP工具定义列表().map((工具) => ({
        name: 工具.name,
        description: 工具.description,
        inputSchema: 文风中转JSON对象模式.parse(工具.inputSchema),
      }))
      return { type: 'tools', tools: 工具列表 }
    }
    case 'tools/call': {
      let 工具名 = 操作.params['name']
      if (typeof 工具名 !== 'string' || 工具名 === '') return { type: 'error', message: '缺少工具名称' }
      let 原始参数 = 操作.params['arguments']
      let 工具参数 =
        typeof 原始参数 === 'object' && 原始参数 !== null && Array.isArray(原始参数) === false
          ? (原始参数 as Record<string, unknown>)
          : {}
      let 结果 = await 执行写作MCP工具(用户id, 工具名, 工具参数)
      return { type: 'mcp', content: 结果.content, ...(结果.isError !== undefined ? { isError: 结果.isError } : {}) }
    }
  }
}
