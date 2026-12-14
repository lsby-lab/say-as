import { 文风角色摘要 } from '../../../model/style/style-corpus'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import {
  停止本地AI连接,
  取AI连接状态,
  可使用本地AI连接,
  启用本地AI连接,
  撤销本地AI连接,
  监听AI连接状态,
} from '../../global/manager/style-relay-manager'
import { 构造中转MCP地址, 读取中转登记 } from '../../global/manager/style-relay-store'
import { 成功提示, 警告提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 复选框 } from '../general/form/form-checkbox'
import { 密码输入框, 普通输入框 } from '../general/form/form-input'
import { 自动伸缩文本框 } from '../general/form/form-textarea'

export async function 打开AI模型配置弹窗(): Promise<void> {
  let 现有配置: { baseUrl: string; apiKey: string; modelName: string; supportsToolCall: boolean } | null = null
  try {
    let 响应 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
    现有配置 = 响应.config
  } catch (错误) {
    错误提示(`读取 AI 配置失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    return
  }

  let 地址输入 = new 普通输入框({
    占位符: '例如 https://api.openai.com/v1',
    值: 现有配置?.baseUrl ?? 'https://api.openai.com/v1',
    宿主样式: { width: '100%' },
  })
  let 密钥输入 = new 密码输入框({ 占位符: 'sk-...', 值: 现有配置?.apiKey ?? '', 宿主样式: { width: '100%' } })
  let 模型输入 = new 普通输入框({
    占位符: '例如 gpt-4o-mini / deepseek-chat',
    值: 现有配置?.modelName ?? '',
    宿主样式: { width: '100%' },
  })
  let 工具调用勾选 = new 复选框({ 标签: '模型支持函数调用（Tool Call）', 值: 现有配置?.supportsToolCall ?? true })

  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  let 内容 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' } })
  内容.append(
    创建元素('p', {
      textContent:
        '在「添加示例」弹窗点击 AI 生成或批量生成时，会在浏览器本地调用此模型。密钥仅保存在本地浏览器数据库。',
      style: { margin: '0', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '接口地址（Base URL）' }), 地址输入],
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: 'API Key' }), 密钥输入],
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '模型名称' }), 模型输入],
    }),
    工具调用勾选,
    尾部,
  )

  let 弹窗 = 显示模态框({ 标题: 'AI 模型配置' }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: '保存配置',
      点击处理函数: async (): Promise<void> => {
        let baseUrl = 地址输入.获得值().trim()
        let apiKey = 密钥输入.获得值().trim()
        let modelName = 模型输入.获得值().trim()
        if (baseUrl === '' || apiKey === '' || modelName === '') {
          警告提示('请完整填写接口地址、API Key 和模型名称')
          return
        }
        await API管理器.请求postJson并处理错误('/api/project/style/ai-config-save', {
          baseUrl,
          apiKey,
          modelName,
          supportsToolCall: 工具调用勾选.获得值(),
        })
        成功提示('AI 模型配置已保存')
        await 弹窗.关闭()
      },
    }),
  )
}

export function 打开角色编辑弹窗(现有角色: 文风角色摘要 | null, 完成回调: (roleId?: string) => Promise<void>): void {
  let 名称输入 = new 普通输入框({
    占位符: '例如：鲁迅、毒舌小学生',
    值: 现有角色?.name ?? '',
    宿主样式: { width: '100%' },
  })
  let 描述输入 = new 自动伸缩文本框({
    占位符: '必填：描述角色的性格、口吻、常用称呼或语言风格',
    值: 现有角色?.description ?? '',
    最小高度: '84px',
    最大高度: '180px',
    回车提交: false,
    宿主样式: { width: '100%' },
  })

  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  let 内容 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' } })
  内容.append(
    创建元素('p', {
      textContent: '新建角色后默认示例池为空。角色说明为必填项，用于在池子为空时引导 AI 冷启动生成例句。',
      style: { margin: '0', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '角色名称 *' }), 名称输入],
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '角色说明 *' }), 描述输入],
    }),
    尾部,
  )

  let 弹窗 = 显示模态框({ 标题: 现有角色 === null ? '新建文风角色' : `编辑角色「${现有角色.name}」` }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: 现有角色 === null ? '创建角色' : '保存修改',
      点击处理函数: async (): Promise<void> => {
        let name = 名称输入.获得值().trim()
        let description = 描述输入.获得值().trim()
        if (name === '') {
          警告提示('请输入角色名称')
          return
        }
        if (description === '') {
          警告提示('请填写角色说明')
          return
        }
        if (现有角色 === null) {
          let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-create', { name, description })
          成功提示('角色已创建')
          await 弹窗.关闭()
          await 完成回调(结果.id)
          return
        }
        await API管理器.请求postJson并处理错误('/api/project/style/role-update', {
          roleId: 现有角色.id,
          name,
          description,
        })
        成功提示('角色已更新')
        await 弹窗.关闭()
        await 完成回调(现有角色.id)
      },
    }),
  )
}

export function 打开MCP连接配置弹窗(): void {
  if (可使用本地AI连接() === false) {
    警告提示('当前环境未启用纯前端 MCP 中转（需要 pure-frontend + LOCAL_MODE + MCP_RELAY_ENABLED）')
    return
  }

  let 状态文本 = 创建元素('div', {
    textContent: `当前状态：${取AI连接状态()}`,
    style: {
      padding: 'var(--间距-2) var(--间距-3)',
      background: 'var(--面板背景颜色)',
      border: '1px solid var(--边框颜色)',
      borderRadius: 'var(--圆角-中)',
      fontSize: 'var(--字号-正文)',
    },
  })

  let 地址框 = 创建元素('pre', {
    style: {
      margin: '0',
      padding: 'var(--间距-2) var(--间距-3)',
      background: 'var(--面板背景颜色)',
      border: '1px solid var(--边框颜色)',
      borderRadius: 'var(--圆角-中)',
      overflowX: 'auto',
      fontSize: 'var(--字号-小)',
    },
  })

  let 刷新视图 = (): void => {
    状态文本.textContent = `当前状态：${取AI连接状态()}`
    let 登记 = 读取中转登记()
    if (登记 === null) {
      地址框.textContent = '尚未生成中转连接，点击下方“连接并生成配置”即可获取专属 MCP 地址与令牌。'
      return
    }
    let 地址 = 构造中转MCP地址(登记)
    地址框.textContent = JSON.stringify(
      { mcpServers: { 'say-as': { url: 地址, headers: { Authorization: `Bearer ${登记.token}` } } } },
      null,
      2,
    )
  }

  let 取消监听 = 监听AI连接状态(刷新视图)
  刷新视图()

  let 尾部 = 创建元素('div', {
    style: {
      display: 'flex',
      justifyContent: 'flex-end',
      flexWrap: 'wrap',
      gap: 'var(--间距-2)',
      marginTop: 'var(--间距-2)',
    },
  })
  尾部.append(
    new 普通按钮({
      文本: '复制配置',
      点击处理函数: async (): Promise<void> => {
        let 登记 = 读取中转登记()
        if (登记 === null) {
          警告提示('请先点击“连接并生成配置”')
          return
        }
        await navigator.clipboard.writeText(地址框.textContent)
        成功提示('已复制 MCP 配置 JSON')
      },
    }),
    new 普通按钮({
      文本: '断开',
      点击处理函数: (): void => {
        停止本地AI连接()
      },
    }),
    new 普通按钮({
      文本: '撤销旧连接',
      点击处理函数: async (): Promise<void> => {
        await 撤销本地AI连接()
        成功提示('旧连接已撤销')
      },
    }),
    new 主要按钮({
      文本: '连接并生成配置',
      点击处理函数: async (): Promise<void> => {
        await 启用本地AI连接()
        刷新视图()
      },
    }),
  )

  let 内容 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' } })
  内容.append(
    状态文本,
    创建元素('p', {
      textContent:
        '纯前端模式下，浏览器会通过 Cloudflare 中转接收本地智能体的 MCP 工具调用，所有数据留在本地浏览器。使用期间请保持本页面标签页打开。',
      style: { margin: '0', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
    }),
    地址框,
    尾部,
  )

  显示模态框(
    {
      标题: 'MCP 本地智能体接入',
      关闭回调: (): void => {
        取消监听()
      },
    },
    内容,
  )
}
