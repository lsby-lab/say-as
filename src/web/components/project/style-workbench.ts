import { 文风角色摘要, 示例池条目 } from '../../../model/style/style-corpus'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 取AI连接状态, 可使用本地AI连接, 监听AI连接状态 } from '../../global/manager/style-relay-manager'
import { 成功提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 构建示例池卡片, type 来源筛选 } from './style-example-pool'
import { 打开AI模型配置弹窗, 打开MCP连接配置弹窗, 打开角色编辑弹窗 } from './style-modals'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 文风工作台组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-style-workbench', this)
  }

  private 角色列表: 文风角色摘要[] = []
  private 当前角色id: string | null = null
  private 当前角色详情: { role: 文风角色摘要; examples: 示例池条目[] } | null = null
  private 当前筛选: 来源筛选 = '全部'

  private 状态按钮: 普通按钮 | null = null
  private 左侧列表容器: HTMLDivElement | null = null
  private 右侧详情容器: HTMLElement | null = null
  private 取消连接监听: (() => void) | null = null

  protected override async 当加载时(): Promise<void> {
    this.获得宿主样式().width = '100%'
    this.shadow.replaceChildren(this.构建骨架())

    if (可使用本地AI连接() === true) {
      this.取消连接监听 = 监听AI连接状态((): void => {
        this.状态按钮?.设置文本(`MCP：${取AI连接状态()}`)
      })
    }

    await this.加载角色列表()
  }

  protected override 当卸载时(): void {
    this.取消连接监听?.()
    this.取消连接监听 = null
  }

  private 构建骨架(): HTMLElement {
    let 页面 = 创建元素('main', {
      style: {
        width: 'min(1180px, calc(100% - 32px))',
        margin: '0 auto',
        padding: 'var(--间距-5) 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-4)',
      },
    })

    let 状态按钮 = new 普通按钮({
      文本: 可使用本地AI连接() === true ? `MCP：${取AI连接状态()}` : 'MCP 中转未启用',
      点击处理函数: (): void => 打开MCP连接配置弹窗(),
    })
    this.状态按钮 = 状态按钮

    let 头部 = 创建元素('header', {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 'var(--间距-3)',
        paddingBottom: 'var(--间距-3)',
        borderBottom: '1px solid var(--边框颜色)',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
          children: [
            创建元素('h1', { textContent: 'Say-As 文风角色与示例池', style: { margin: '0', fontSize: '20px' } }),
            创建元素('span', {
              textContent: '纯前端本地存储 · 手动或 AI 辅助构建角色示例池 · 经 MCP 注入本地智能体',
              style: { fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
            }),
          ],
        }),
        创建元素('div', {
          style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-2)' },
          children: [
            new 普通按钮({
              文本: 'AI 模型配置',
              点击处理函数: async (): Promise<void> => {
                await 打开AI模型配置弹窗()
              },
            }),
            状态按钮,
          ],
        }),
      ],
    })

    let 左侧栏 = 创建元素('aside', {
      style: {
        width: '280px',
        flexShrink: '0',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
        padding: 'var(--间距-3)',
        background: 'var(--面板背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
      },
    })

    let 左侧列表容器 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-2)' } })
    this.左侧列表容器 = 左侧列表容器

    左侧栏.append(
      创建元素('div', {
        style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
        children: [
          创建元素('strong', { textContent: '角色列表' }),
          new 主要按钮({
            文本: '+ 新建角色',
            尺寸: '紧凑',
            点击处理函数: (): void => {
              打开角色编辑弹窗(null, async (新id?: string): Promise<void> => {
                if (新id !== undefined) this.当前角色id = 新id
                await this.加载角色列表()
              })
            },
          }),
        ],
      }),
      左侧列表容器,
    )

    let 右侧详情容器 = 创建元素('section', {
      style: { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: 'var(--间距-4)' },
    })
    this.右侧详情容器 = 右侧详情容器

    let 主体 = 创建元素('div', {
      style: { display: 'flex', alignItems: 'flex-start', gap: 'var(--间距-4)', flexWrap: 'wrap' },
      children: [左侧栏, 右侧详情容器],
    })

    页面.append(头部, 主体)
    return 页面
  }

  private async 加载角色列表(): Promise<void> {
    try {
      let 响应 = await API管理器.请求postJson并处理错误('/api/project/style/role-list', {})
      this.角色列表 = 响应.roles
      if (this.当前角色id === null || this.角色列表.some((项): boolean => 项.id === this.当前角色id) === false) {
        this.当前角色id = this.角色列表[0]?.id ?? null
      }
      this.渲染左侧列表()
      await this.加载当前角色详情()
    } catch (错误) {
      错误提示(`加载角色列表失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    }
  }

  private 渲染左侧列表(): void {
    if (this.左侧列表容器 === null) return
    if (this.角色列表.length === 0) {
      this.左侧列表容器.replaceChildren(
        创建元素('div', {
          textContent: '暂无角色，点击上方“+ 新建角色”开始。',
          style: { color: 'var(--次要文字颜色)', fontSize: 'var(--字号-小)', padding: 'var(--间距-3) 0' },
        }),
      )
      return
    }

    let 节点列表 = this.角色列表.map((角色): HTMLElement => {
      let 是否选中 = 角色.id === this.当前角色id
      let 卡片 = 创建元素('button', {
        type: 'button',
        style: {
          textAlign: 'left',
          width: '100%',
          padding: 'var(--间距-2) var(--间距-3)',
          borderRadius: 'var(--圆角-中)',
          border: 是否选中 === true ? '1px solid var(--主色调)' : '1px solid var(--边框颜色)',
          background: 是否选中 === true ? 'var(--选中背景颜色)' : 'var(--卡片背景颜色)',
          color: 'var(--文字颜色)',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        },
        children: [
          创建元素('div', {
            style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--间距-2)' },
            children: [
              创建元素('span', { textContent: 角色.name, style: { fontWeight: '600' } }),
              创建元素('span', {
                textContent: `${角色.enabledCount} 条`,
                style: { fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
              }),
            ],
          }),
          创建元素('span', {
            textContent: 角色.description,
            style: {
              fontSize: 'var(--字号-小)',
              color: 'var(--次要文字颜色)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            },
          }),
        ],
      })
      卡片.onclick = (): void => {
        this.当前角色id = 角色.id
        this.渲染左侧列表()
        void this.加载当前角色详情()
      }
      return 卡片
    })
    this.左侧列表容器.replaceChildren(...节点列表)
  }

  private async 加载当前角色详情(): Promise<void> {
    if (this.右侧详情容器 === null) return
    if (this.当前角色id === null) {
      this.当前角色详情 = null
      this.右侧详情容器.replaceChildren(
        创建元素('div', {
          textContent: '请先在左侧新建一个文风角色。',
          style: {
            padding: 'var(--间距-6)',
            border: '1px dashed var(--边框颜色)',
            borderRadius: 'var(--圆角-大)',
            color: 'var(--次要文字颜色)',
            textAlign: 'center',
          },
        }),
      )
      return
    }
    try {
      let 响应 = await API管理器.请求postJson并处理错误('/api/project/style/role-detail', { roleId: this.当前角色id })
      this.当前角色详情 = 响应
      this.渲染右侧详情()
    } catch (错误) {
      错误提示(`加载角色详情失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    }
  }

  private 渲染右侧详情(): void {
    if (this.右侧详情容器 === null || this.当前角色详情 === null) return
    let { role, examples } = this.当前角色详情

    let 头部卡片 = 创建元素('div', {
      style: {
        padding: 'var(--间距-4)',
        background: 'var(--卡片背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
      },
      children: [
        创建元素('div', {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 'var(--间距-3)',
            flexWrap: 'wrap',
          },
          children: [
            创建元素('div', {
              style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
              children: [
                创建元素('h2', { textContent: role.name, style: { margin: '0', fontSize: '18px' } }),
                创建元素('span', {
                  textContent: `角色说明：${role.description}`,
                  style: { fontSize: 'var(--字号-正文)', color: 'var(--文字颜色)' },
                }),
                创建元素('span', {
                  textContent: `当前可用 ${role.enabledCount} 条（原始语料 ${role.rawCount} / AI扩写 ${role.aiCount} / 手动添加 ${role.manualCount}）`,
                  style: { fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
                }),
              ],
            }),
            创建元素('div', {
              style: { display: 'flex', gap: 'var(--间距-2)' },
              children: [
                new 普通按钮({
                  文本: '编辑角色',
                  尺寸: '紧凑',
                  点击处理函数: (): void => {
                    打开角色编辑弹窗(role, async (): Promise<void> => {
                      await this.加载角色列表()
                    })
                  },
                }),
                new 普通按钮({
                  文本: '删除角色',
                  尺寸: '紧凑',
                  点击处理函数: async (): Promise<void> => {
                    let 确认 = await 显示确认对话框(`确定删除角色「${role.name}」及其全部示例池吗？`)
                    if (确认 === false) return
                    await API管理器.请求postJson并处理错误('/api/project/style/role-delete', { roleId: role.id })
                    成功提示('角色已删除')
                    this.当前角色id = null
                    await this.加载角色列表()
                  },
                }),
              ],
            }),
          ],
        }),
        ...(role.lensSummary !== ''
          ? [
              创建元素('pre', {
                textContent: `最近一次心理学文风透镜摘要：\n${role.lensSummary}`,
                style: {
                  margin: '0',
                  padding: 'var(--间距-2) var(--间距-3)',
                  background: 'var(--面板背景颜色)',
                  borderRadius: 'var(--圆角-中)',
                  fontSize: 'var(--字号-小)',
                  color: 'var(--次要文字颜色)',
                  whiteSpace: 'pre-wrap',
                },
              }),
            ]
          : []),
      ],
    })

    let 池子卡片 = 构建示例池卡片({
      role,
      examples,
      当前筛选: this.当前筛选,
      切换筛选: (新筛选: 来源筛选): void => {
        this.当前筛选 = 新筛选
        this.渲染右侧详情()
      },
      刷新列表: async (): Promise<void> => {
        await this.加载角色列表()
      },
    })
    this.右侧详情容器.replaceChildren(头部卡片, 池子卡片)
  }
}
