import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 成功提示, 警告提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 复选框 } from '../general/form/form-checkbox'
import { 密码输入框, 普通输入框 } from '../general/form/form-input'
import { 常用服务商列表, 按地址查找服务商, type 常用服务商 } from './style-ai-providers'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class AI模型配置面板组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-style-ai-config-panel', this)
  }

  private 地址输入: 普通输入框 | null = null
  private 密钥密码输入: 密码输入框 | null = null
  private 密钥明文输入: 普通输入框 | null = null
  private 模型输入: 普通输入框 | null = null
  private 工具调用勾选: 复选框 | null = null
  private 兼容提示元素: HTMLDivElement | null = null
  private 密钥外链元素: HTMLAnchorElement | null = null
  private 候选模型容器: HTMLDivElement | null = null
  private 测试状态徽章: HTMLSpanElement | null = null
  private 服务商按钮映射 = new Map<string, HTMLButtonElement>()
  private 候选模型列表: string[] = []
  private 显示密钥 = false

  protected override async 当加载时(): Promise<void> {
    this.获得宿主样式().width = '100%'
    this.shadow.replaceChildren(this.构建骨架())
    await this.加载配置()
  }

  private 构建骨架(): HTMLElement {
    let 容器 = 创建元素('section', {
      style: {
        width: 'min(900px, calc(100% - 32px))',
        margin: '0 auto',
        padding: 'var(--间距-5) 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-4)',
      },
    })

    let 标题区 = 创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [
        创建元素('h2', { textContent: 'AI 模型服务配置', style: { margin: '0', fontSize: '18px' } }),
        创建元素('p', {
          textContent:
            '说明：此处的 AI 仅用于在新建/编辑角色时自动生成名称与简介；通过 MCP 生成文本时使用的是宿主智能体自身的额度，不会消耗此处配置的 AI。',
          style: { margin: '0', fontSize: '13px', color: 'var(--次要文字颜色)', lineHeight: '1.5' },
        }),
      ],
    })

    let 服务商栏 = 创建元素('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-2)' } })
    this.服务商按钮映射.clear()
    for (let 服务商 of 常用服务商列表) {
      let 按钮 = 创建元素('button', {
        type: 'button',
        textContent: 服务商.名称,
        style: {
          padding: '6px 12px',
          borderRadius: 'var(--圆角-中)',
          border: '1px solid var(--边框颜色)',
          background: 'var(--面板背景颜色)',
          color: 'var(--正文文字颜色)',
          cursor: 'pointer',
          fontSize: 'var(--字号-小)',
        },
      })
      按钮.onclick = (): void => this.选择服务商(服务商)
      this.服务商按钮映射.set(服务商.url, 按钮)
      服务商栏.append(按钮)
    }

    let 兼容提示 = 创建元素('div', {
      style: {
        display: 'none',
        padding: 'var(--间距-2) var(--间距-3)',
        borderRadius: 'var(--圆角-中)',
        border: '1px solid var(--边框颜色)',
        background: 'var(--面板背景颜色)',
        color: 'var(--次要文字颜色)',
        fontSize: 'var(--字号-小)',
      },
    })
    this.兼容提示元素 = 兼容提示

    let 地址输入 = new 普通输入框({
      占位符: '例如 https://api.openai.com/v1',
      值: 'https://api.openai.com/v1',
      宿主样式: { width: '100%' },
    })
    this.地址输入 = 地址输入

    let 密钥密码输入 = new 密码输入框({ 占位符: 'sk-...', 值: '', 宿主样式: { flex: '1', minWidth: '0' } })
    let 密钥明文输入 = new 普通输入框({
      占位符: 'sk-...',
      值: '',
      宿主样式: { display: 'none', flex: '1', minWidth: '0' },
    })
    密钥密码输入.监听发出事件('输入', (事件): void => 密钥明文输入.设置值(事件.detail))
    密钥明文输入.监听发出事件('输入', (事件): void => 密钥密码输入.设置值(事件.detail))
    this.密钥密码输入 = 密钥密码输入
    this.密钥明文输入 = 密钥明文输入

    let 显隐按钮 = new 普通按钮({
      文本: '显示',
      点击处理函数: (): void => {
        this.显示密钥 = this.显示密钥 === false
        密钥密码输入.获得宿主样式().display = this.显示密钥 === true ? 'none' : ''
        密钥明文输入.获得宿主样式().display = this.显示密钥 === true ? '' : 'none'
        显隐按钮.设置文本(this.显示密钥 === true ? '隐藏' : '显示')
      },
    })

    let 密钥外链 = 创建元素('a', {
      target: '_blank',
      rel: 'noopener noreferrer',
      textContent: '获取 API Key',
      style: { display: 'none', fontSize: 'var(--字号-小)', color: 'var(--主题主色)' },
    })
    this.密钥外链元素 = 密钥外链

    let 模型输入 = new 普通输入框({
      占位符: '例如 gpt-4o-mini / deepseek-chat',
      值: '',
      宿主样式: { flex: '1', minWidth: '0' },
    })
    this.模型输入 = 模型输入

    let 拉取模型按钮 = new 普通按钮({
      文本: '拉取可用模型',
      点击处理函数: async (): Promise<void> => {
        await this.拉取远端模型()
      },
    })

    let 候选模型容器 = 创建元素('div', {
      style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-1)', marginTop: '4px' },
    })
    this.候选模型容器 = 候选模型容器

    let 工具调用勾选 = new 复选框({ 标签: '支持函数调用', 值: true })
    this.工具调用勾选 = 工具调用勾选

    let 测试状态徽章 = 创建元素('span', {
      style: {
        display: 'none',
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: 'var(--字号-小)',
        border: '1px solid var(--边框颜色)',
      },
    })
    this.测试状态徽章 = 测试状态徽章

    let 操作栏 = 创建元素('div', {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 'var(--间距-2)',
        paddingTop: 'var(--间距-2)',
        borderTop: '1px solid var(--边框颜色)',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', alignItems: 'center', gap: 'var(--间距-2)' },
          children: [
            new 普通按钮({
              文本: '测试连接',
              点击处理函数: async (): Promise<void> => {
                await this.测试连接()
              },
            }),
            测试状态徽章,
          ],
        }),
        new 主要按钮({
          文本: '保存配置',
          点击处理函数: async (): Promise<void> => {
            await this.保存配置()
          },
        }),
      ],
    })

    let 表单卡片 = 创建元素('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
        padding: 'var(--间距-4)',
        background: 'var(--卡片背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
          children: [创建元素('span', { textContent: '常用服务商预设' }), 服务商栏, 兼容提示],
        }),
        创建元素('label', {
          style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
          children: [创建元素('span', { textContent: '接口地址（Base URL）' }), 地址输入],
        }),
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
          children: [
            创建元素('div', {
              style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
              children: [创建元素('span', { textContent: 'API Key' }), 密钥外链],
            }),
            创建元素('div', {
              style: { display: 'flex', gap: 'var(--间距-2)', alignItems: 'center' },
              children: [密钥密码输入, 密钥明文输入, 显隐按钮],
            }),
          ],
        }),
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
          children: [
            创建元素('span', { textContent: '模型名称' }),
            创建元素('div', {
              style: { display: 'flex', gap: 'var(--间距-2)', alignItems: 'center' },
              children: [模型输入, 拉取模型按钮],
            }),
            候选模型容器,
          ],
        }),
        工具调用勾选,
        操作栏,
      ],
    })

    容器.append(标题区, 表单卡片)
    return 容器
  }

  private async 加载配置(): Promise<void> {
    try {
      let 响应 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
      let 配置 = 响应.config
      if (配置 !== null) {
        this.地址输入?.设置值(配置.baseUrl)
        this.密钥密码输入?.设置值(配置.apiKey)
        this.密钥明文输入?.设置值(配置.apiKey)
        this.模型输入?.设置值(配置.modelName)
        this.工具调用勾选?.设置值(配置.supportsToolCall)
        let 匹配服务商 = 按地址查找服务商(配置.baseUrl)
        this.候选模型列表 = 匹配服务商 !== undefined ? [...匹配服务商.models] : []
        this.更新服务商高亮与提示(配置.baseUrl)
      } else {
        let 默认商 = 常用服务商列表[0]
        if (默认商 !== undefined) {
          this.候选模型列表 = [...默认商.models]
          this.更新服务商高亮与提示(默认商.url)
        }
      }
      this.渲染候选模型()
    } catch (错误) {
      错误提示(`读取 AI 配置失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    }
  }

  private 选择服务商(服务商: 常用服务商): void {
    this.地址输入?.设置值(服务商.url)
    if (服务商.model !== '') this.模型输入?.设置值(服务商.model)
    this.候选模型列表 = [...服务商.models]
    this.清除测试状态()
    this.更新服务商高亮与提示(服务商.url)
    this.渲染候选模型()
  }

  private 更新服务商高亮与提示(当前地址: string): void {
    let 规范化 = 当前地址.trim().replace(/\/+$/u, '')
    for (let [url, 按钮] of this.服务商按钮映射) {
      let 选中 = url === 规范化
      按钮.style.borderColor = 选中 === true ? 'var(--主题主色)' : 'var(--边框颜色)'
      按钮.style.color = 选中 === true ? 'var(--主题主色)' : 'var(--正文文字颜色)'
    }
    let 匹配 = 按地址查找服务商(规范化)
    if (this.兼容提示元素 !== null) {
      if (匹配 !== undefined && 匹配.浏览器兼容说明 !== '') {
        this.兼容提示元素.textContent = `提示：${匹配.浏览器兼容说明}`
        this.兼容提示元素.style.display = 'block'
      } else {
        this.兼容提示元素.style.display = 'none'
      }
    }
    if (this.密钥外链元素 !== null) {
      if (匹配?.apikeyUrl !== undefined) {
        this.密钥外链元素.href = 匹配.apikeyUrl
        this.密钥外链元素.style.display = 'inline'
      } else {
        this.密钥外链元素.style.display = 'none'
      }
    }
  }

  private 渲染候选模型(): void {
    if (this.候选模型容器 === null) return
    let 节点列表: HTMLElement[] = []
    for (let 模型名 of this.候选模型列表.slice(0, 24)) {
      let 按钮 = 创建元素('button', {
        type: 'button',
        textContent: 模型名,
        style: {
          padding: '3px 8px',
          borderRadius: 'var(--圆角-小)',
          border: '1px solid var(--边框颜色)',
          background: 'var(--面板背景颜色)',
          color: 'var(--次要文字颜色)',
          cursor: 'pointer',
          fontSize: 'var(--字号-小)',
        },
      })
      按钮.onclick = (): void => {
        this.模型输入?.设置值(模型名)
        this.清除测试状态()
      }
      节点列表.push(按钮)
    }
    this.候选模型容器.replaceChildren(...节点列表)
  }

  private 清除测试状态(): void {
    if (this.测试状态徽章 !== null) this.测试状态徽章.style.display = 'none'
  }

  private 获得密钥值(): string {
    if (this.显示密钥 === true) return this.密钥明文输入?.获得值().trim() ?? ''
    return this.密钥密码输入?.获得值().trim() ?? ''
  }

  private async 拉取远端模型(): Promise<void> {
    let baseUrl = this.地址输入?.获得值().trim() ?? ''
    let apiKey = this.获得密钥值()
    try {
      let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-models-list', { baseUrl, apiKey })
      if (结果.models.length === 0) {
        警告提示('接口未返回可用模型')
        return
      }
      this.候选模型列表 = 结果.models
      this.渲染候选模型()
      成功提示(`已拉取 ${结果.models.length} 个模型`)
    } catch (错误) {
      错误提示(`拉取模型失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    }
  }

  private async 测试连接(): Promise<void> {
    let baseUrl = this.地址输入?.获得值().trim() ?? ''
    let apiKey = this.获得密钥值()
    let modelName = this.模型输入?.获得值().trim() ?? ''
    if (baseUrl === '' || apiKey === '' || modelName === '') {
      警告提示('请先填写接口地址、API Key 和模型名称')
      return
    }
    let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-test', {
      baseUrl,
      apiKey,
      modelName,
    })
    if (this.测试状态徽章 !== null) {
      this.测试状态徽章.style.display = 'inline-block'
      this.测试状态徽章.textContent = 结果.成功 === true ? '连接正常' : `连接失败：${结果.消息}`
      this.测试状态徽章.style.color = 结果.成功 === true ? 'var(--成功颜色, #16a34a)' : 'var(--错误颜色, #dc2626)'
      this.测试状态徽章.style.borderColor = 结果.成功 === true ? 'var(--成功颜色, #16a34a)' : 'var(--错误颜色, #dc2626)'
    }
  }

  private async 保存配置(): Promise<void> {
    let baseUrl = this.地址输入?.获得值().trim() ?? ''
    let apiKey = this.获得密钥值()
    let modelName = this.模型输入?.获得值().trim() ?? ''
    if (baseUrl === '' || apiKey === '' || modelName === '') {
      警告提示('请完整填写接口地址、API Key 和模型名称')
      return
    }
    await API管理器.请求postJson并处理错误('/api/project/style/ai-config-save', {
      baseUrl,
      apiKey,
      modelName,
      supportsToolCall: this.工具调用勾选?.获得值() ?? true,
    })
    成功提示('AI 模型配置已保存')
  }
}
