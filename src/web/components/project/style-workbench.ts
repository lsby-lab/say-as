import type { 可选风格参数V3, 文风角色摘要, 角色例句 } from '../../../model/style/style-role-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 成功提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 打开添加例句弹窗 } from './style-example-modal'
import { 打开角色编辑弹窗 } from './style-modals'

type 发出事件类型 = {}
type 监听事件类型 = {}

function 格式化参数标签(参数: 可选风格参数V3): string[] {
  let 标签列表: string[] = []
  if (参数.听话人称呼 !== undefined) 标签列表.push(`听话人：${参数.听话人称呼}`)
  if (参数.语域?.权力差 !== undefined) 标签列表.push(`权力差：${参数.语域.权力差}`)
  if (参数.语域?.社交距离 !== undefined) 标签列表.push(`社交距离：${参数.语域.社交距离}`)
  if (参数.语域?.语式媒介 !== undefined) 标签列表.push(`媒介：${参数.语域.语式媒介}`)
  if (参数.内容?.事件颗粒度 !== undefined) 标签列表.push(`颗粒度：${参数.内容.事件颗粒度}`)
  if (参数.内容?.允许现场闲笔 !== undefined) 标签列表.push(`现场闲笔：${参数.内容.允许现场闲笔 ? '允许' : '禁用'}`)
  if (参数.话语?.叙事推进偏好 !== undefined) 标签列表.push(`叙事：${参数.话语.叙事推进偏好}`)
  if (参数.话语?.段落合并倾向 !== undefined) 标签列表.push(`分段：${参数.话语.段落合并倾向}`)
  if (参数.礼貌?.缓冲倾向 !== undefined) 标签列表.push(`礼貌：${参数.礼貌.缓冲倾向}`)
  if (参数.行为?.语力偏好 !== undefined) 标签列表.push(`语力：${参数.行为.语力偏好}`)
  if (参数.行为?.情绪波动幅度 !== undefined) 标签列表.push(`情绪波动：${参数.行为.情绪波动幅度}`)
  if (参数.评价?.默认介入倾向 !== undefined) 标签列表.push(`介入：${参数.评价.默认介入倾向}`)
  if (参数.评价?.修饰克制度 !== undefined) 标签列表.push(`修饰：${参数.评价.修饰克制度}`)
  if (参数.评价?.评价密度 !== undefined) 标签列表.push(`评价密度：${参数.评价.评价密度}`)
  if (参数.裁剪?.省略倾向 !== undefined) 标签列表.push(`省略：${参数.裁剪.省略倾向}`)
  if (参数.裁剪?.句法合并倾向 !== undefined) 标签列表.push(`合并：${参数.裁剪.句法合并倾向}`)
  if (参数.扩展?.扩展强度 !== undefined) 标签列表.push(`扩展：${参数.扩展.扩展强度}`)
  if (参数.扩展?.偏好扩展方向 !== undefined) 标签列表.push(`扩展方向：${参数.扩展.偏好扩展方向}`)
  if (参数.结构?.焦点约束倾向 !== undefined) 标签列表.push(`焦点：${参数.结构.焦点约束倾向}`)
  if (参数.词汇?.语域倾向 !== undefined) 标签列表.push(`语域：${参数.词汇.语域倾向}`)
  if (参数.词汇?.虚词密度倾向 !== undefined) 标签列表.push(`虚词：${参数.词汇.虚词密度倾向}`)
  if (参数.韵律?.句长倾向 !== undefined) 标签列表.push(`句长：${参数.韵律.句长倾向}`)
  if (参数.韵律?.停顿节奏倾向 !== undefined) 标签列表.push(`节奏：${参数.韵律.停顿节奏倾向}`)
  if (参数.韵律?.典型句长区间 !== undefined)
    标签列表.push(`句长区间：${参数.韵律.典型句长区间[0]}~${参数.韵律.典型句长区间[1]}字`)
  if (参数.韵律?.偏好结尾标点 !== undefined)
    标签列表.push(`结尾标点：${参数.韵律.偏好结尾标点 === '' ? '无' : 参数.韵律.偏好结尾标点}`)
  return 标签列表
}

export class 文风工作台组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-style-workbench', this)
  }

  private 角色列表: 文风角色摘要[] = []
  private 当前角色id: string | null = null
  private 当前角色: 文风角色摘要 | null = null
  private 当前例句列表: 角色例句[] = []

  private 左侧列表容器: HTMLDivElement | null = null
  private 左侧参数容器: HTMLDivElement | null = null
  private 右侧详情容器: HTMLElement | null = null
  private 角色操作按钮组: HTMLDivElement | null = null

  protected override async 当加载时(): Promise<void> {
    this.获得宿主样式().width = '100%'
    this.shadow.replaceChildren(this.构建骨架())

    await this.加载角色列表()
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

    let 刷新按钮 = new 普通按钮({
      文本: '刷新角色',
      尺寸: '紧凑',
      点击处理函数: async (): Promise<void> => {
        await this.加载角色列表()
        成功提示('已刷新角色列表')
      },
    })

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
          style: { display: 'flex', flexDirection: 'column', gap: '4px' },
          children: [
            创建元素('h1', { textContent: '文风工作台', style: { margin: '0', fontSize: '20px' } }),
            创建元素('span', {
              textContent: '可手动添加、修改、删除角色，或通过「MCP 接入」由外部智能体创建与写作。',
              style: { fontSize: '12px', color: 'var(--次要文字颜色)' },
            }),
          ],
        }),
        刷新按钮,
      ],
    })

    let 左侧栏 = 创建元素('aside', {
      style: { width: '320px', flexShrink: '0', display: 'flex', flexDirection: 'column', gap: 'var(--间距-4)' },
    })

    let 左侧列表容器 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-2)' } })
    this.左侧列表容器 = 左侧列表容器

    let 角色操作按钮组 = 创建元素('div', {
      style: { display: 'none', gap: '6px', alignItems: 'center' },
      children: [
        new 普通按钮({
          文本: '编辑',
          尺寸: '紧凑',
          点击处理函数: async (): Promise<void> => {
            let 角色 = this.当前角色
            if (角色 === null) return
            if ((await this.确认已配置AI('编辑角色')) === false) return
            打开角色编辑弹窗(角色, async (): Promise<void> => {
              await this.加载角色列表()
            })
          },
        }),
        new 普通按钮({
          文本: '删除',
          尺寸: '紧凑',
          点击处理函数: async (): Promise<void> => {
            let 角色 = this.当前角色
            if (角色 === null) return
            let 确认 = await 显示确认对话框(`确定要删除角色「${角色.name}」吗？删除后无法恢复。`, '删除确认')
            if (确认 === false) return
            try {
              await API管理器.请求postJson并处理错误('/api/project/style/role-delete', { roleId: 角色.id })
              成功提示('已删除角色')
              this.当前角色id = null
              await this.加载角色列表()
            } catch (错误) {
              错误提示(`删除失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
            }
          },
        }),
      ],
    })
    this.角色操作按钮组 = 角色操作按钮组

    let 角色列表卡片 = 创建元素('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
        padding: 'var(--间距-4)',
        background: 'var(--面板背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
        boxShadow: 'var(--浅阴影)',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' },
          children: [
            创建元素('strong', { textContent: '角色列表' }),
            创建元素('div', {
              style: { display: 'flex', gap: '6px', alignItems: 'center' },
              children: [
                角色操作按钮组,
                new 主要按钮({
                  文本: '+ 新建角色',
                  尺寸: '紧凑',
                  点击处理函数: async (): Promise<void> => {
                    if ((await this.确认已配置AI('新建角色')) === false) return
                    打开角色编辑弹窗(null, async (新id?: string): Promise<void> => {
                      if (新id !== undefined) this.当前角色id = 新id
                      await this.加载角色列表()
                    })
                  },
                }),
              ],
            }),
          ],
        }),
        左侧列表容器,
      ],
    })

    let 左侧参数容器 = 创建元素('div', {
      style: {
        display: 'none',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
        padding: 'var(--间距-4)',
        background: 'var(--面板背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
        boxShadow: 'var(--浅阴影)',
      },
    })
    this.左侧参数容器 = 左侧参数容器

    左侧栏.append(角色列表卡片, 左侧参数容器)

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
      let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-list', {})
      this.角色列表 = 结果.roles
      if (this.当前角色id === null || this.角色列表.some((r) => r.id === this.当前角色id) === false) {
        this.当前角色id = this.角色列表[0]?.id ?? null
      }
      this.渲染左侧列表()
      await this.加载当前角色详情()
    } catch (错误) {
      错误提示(`加载角色失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    }
  }

  private async 加载当前角色详情(): Promise<void> {
    if (this.当前角色id === null) {
      this.当前角色 = null
      this.当前例句列表 = []
      this.渲染右侧区域()
      return
    }
    try {
      let [详情结果, 例句结果] = await Promise.all([
        API管理器.请求postJson并处理错误('/api/project/style/role-detail', { roleId: this.当前角色id }),
        API管理器.请求postJson并处理错误('/api/project/style/example-list', { roleId: this.当前角色id }),
      ])
      this.当前角色 = 详情结果.role
      this.当前例句列表 = 例句结果.examples
      this.渲染右侧区域()
    } catch (错误) {
      错误提示(`加载角色详情失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
    }
  }

  private 渲染左侧列表(): void {
    let 容器 = this.左侧列表容器
    if (容器 === null) return

    if (this.角色列表.length === 0) {
      容器.replaceChildren(
        创建元素('div', {
          textContent: '还没有文风角色。可点击右上角「+ 新建角色」，或接入 MCP 让智能体帮你创建。',
          style: { fontSize: '13px', color: 'var(--次要文字颜色)', lineHeight: '1.6', padding: 'var(--间距-2) 0' },
        }),
      )
      return
    }

    let 按钮列表 = this.角色列表.map((角色) => {
      let 选中 = 角色.id === this.当前角色id
      let 项 = 创建元素('button', {
        style: {
          textAlign: 'left',
          padding: '10px 12px',
          borderRadius: 'var(--圆角-中)',
          border: 选中 ? '1px solid var(--主色调)' : '1px solid var(--边框颜色)',
          background: 选中 ? 'var(--悬停背景颜色)' : 'transparent',
          color: 'var(--文字颜色)',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        },
        children: [创建元素('strong', { textContent: 角色.name, style: { fontSize: '14px' } })],
      })
      项.onclick = async (): Promise<void> => {
        this.当前角色id = 角色.id
        this.渲染左侧列表()
        await this.加载当前角色详情()
      }
      return 项
    })

    容器.replaceChildren(...按钮列表)
  }

  private async 确认已配置AI(操作名称: string): Promise<boolean> {
    try {
      let 配置结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
      if (配置结果.config !== null) return true
      let 前往配置 = await 显示确认对话框(
        `${操作名称}需要先配置 AI 模型服务。\n点击「确定」立即前往「系统 -> AI 模型服务」进行配置。`,
        '需要配置 AI 模型服务',
      )
      if (前往配置 === true) {
        window.location.assign('./main.html?tab=system&subtab=ai-config')
      }
      return false
    } catch {
      return false
    }
  }

  private 渲染左侧参数(): void {
    let 容器 = this.左侧参数容器
    if (容器 === null) return

    let 角色 = this.当前角色
    if (this.角色操作按钮组 !== null) {
      this.角色操作按钮组.style.display = 角色 === null ? 'none' : 'flex'
    }
    if (角色 === null) {
      容器.style.display = 'none'
      容器.replaceChildren()
      return
    }

    let 标签列表 = 格式化参数标签(角色.styleParams)
    let 内容节点 =
      标签列表.length > 0
        ? 创建元素('div', {
            style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' },
            children: 标签列表.map((文本) =>
              创建元素('span', {
                textContent: 文本,
                style: {
                  fontSize: '12px',
                  padding: '3px 8px',
                  borderRadius: '999px',
                  border: '1px solid var(--边框颜色)',
                  background: 'var(--背景颜色)',
                  color: 'var(--次要文字颜色)',
                },
              }),
            ),
          })
        : 创建元素('div', {
            textContent: '所有参数均留空，将在写作时使用默认参数。',
            style: { fontSize: '12px', color: 'var(--次要文字颜色)', marginTop: '6px' },
          })

    let 角色信息区 = 创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '8px' },
      children: [
        创建元素('h2', { textContent: 角色.name, style: { margin: '0', fontSize: '16px', wordBreak: 'break-word' } }),
        创建元素('p', {
          textContent: 角色.description,
          style: { margin: '0', fontSize: '13px', lineHeight: '1.6', color: 'var(--文字颜色)' },
        }),
        创建元素('div', {
          textContent: `更新时间：${new Date(角色.updatedAt).toLocaleString()}`,
          style: { fontSize: '12px', color: 'var(--次要文字颜色)' },
        }),
      ],
    })

    let 参数区 = 创建元素('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        paddingTop: 'var(--间距-2)',
        borderTop: '1px solid var(--边框颜色)',
      },
      children: [
        创建元素('div', {
          textContent: `风格参数（${标签列表.length} 项）`,
          style: { fontSize: '12px', fontWeight: '600', color: 'var(--次要文字颜色)' },
        }),
        内容节点,
      ],
    })

    容器.style.display = 'flex'
    容器.replaceChildren(角色信息区, 参数区)
  }

  private 渲染右侧区域(): void {
    this.渲染左侧参数()
    let 容器 = this.右侧详情容器
    if (容器 === null) return

    let 角色 = this.当前角色
    if (角色 === null) {
      容器.replaceChildren(
        创建元素('div', {
          style: {
            padding: 'var(--间距-6)',
            border: '1px dashed var(--边框颜色)',
            borderRadius: 'var(--圆角-大)',
            textAlign: 'center',
            color: 'var(--次要文字颜色)',
            lineHeight: '1.7',
          },
          textContent: '暂无文风角色。可点击左侧「+ 新建角色」手动添加，或在「MCP 接入」页让智能体为你创建。',
        }),
      )
      return
    }

    let 例句列表节点 =
      this.当前例句列表.length > 0
        ? 创建元素('div', {
            style: { display: 'flex', flexDirection: 'column', gap: '8px' },
            children: this.当前例句列表.map((例句) =>
              创建元素('div', {
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: 'var(--圆角-中)',
                  border: '1px solid var(--边框颜色)',
                  background: 'var(--背景颜色)',
                },
                children: [
                  创建元素('p', {
                    textContent: 例句.content,
                    style: {
                      margin: '0',
                      fontSize: '13px',
                      lineHeight: '1.6',
                      color: 'var(--文字颜色)',
                      flex: '1',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    },
                  }),
                  new 普通按钮({
                    文本: '删除',
                    尺寸: '紧凑',
                    点击处理函数: async (): Promise<void> => {
                      try {
                        await API管理器.请求postJson并处理错误('/api/project/style/example-delete', {
                          exampleId: 例句.id,
                        })
                        成功提示('已删除例句')
                        await this.加载当前角色详情()
                      } catch (错误) {
                        错误提示(`删除失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
                      }
                    },
                  }),
                ],
              }),
            ),
          })
        : 创建元素('div', {
            textContent: '暂无参考例句。可点击右上角「+ 添加例句」手写或由 AI 生成，写作时将随机抽样带入。',
            style: { fontSize: '12px', color: 'var(--次要文字颜色)', lineHeight: '1.6' },
          })

    let 例句卡片 = 创建元素('div', {
      style: {
        padding: 'var(--间距-4)',
        background: 'var(--面板背景颜色)',
        border: '1px solid var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
        boxShadow: 'var(--浅阴影)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--间距-3)',
      },
      children: [
        创建元素('div', {
          style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' },
          children: [
            创建元素('div', {
              style: { display: 'flex', flexDirection: 'column', gap: '2px' },
              children: [
                创建元素('h3', { textContent: '参考例句', style: { margin: '0', fontSize: '15px' } }),
                创建元素('span', {
                  textContent: '生成文本时会随机抽样几条作为表层语感参考（可选）',
                  style: { fontSize: '12px', color: 'var(--次要文字颜色)' },
                }),
              ],
            }),
            new 普通按钮({
              文本: '+ 添加例句',
              尺寸: '紧凑',
              点击处理函数: (): void => {
                打开添加例句弹窗(角色, async (): Promise<void> => {
                  await this.加载当前角色详情()
                })
              },
            }),
          ],
        }),
        例句列表节点,
      ],
    })

    容器.replaceChildren(例句卡片)
  }
}
