import type { 文风角色摘要, 角色例句 } from '../../../model/style/style-role-contract'
import { 组件基类 } from '../../base/base'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 成功提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 打开添加例句弹窗 } from './style-example-modal'
import { 打开角色编辑弹窗, 确认AI配置或继续 } from './style-modals'
import { 格式化理论参数分组 } from './style-params-display'
import { 创建AI主导写作卡片 } from './style-write-panel'
import { 创建使用须知按钮 } from './system/notice-dialog'
import { 创建版本升级按钮 } from './system/offline-notice'

type 发出事件类型 = {}
type 监听事件类型 = {}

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
        创建元素('div', {
          style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
          children: [创建版本升级按钮(), 创建使用须知按钮(), 刷新按钮],
        }),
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
            let 继续 = await 确认AI配置或继续(
              '编辑角色',
              '配置 AI 后，可根据灵感或微调后的参数自动生成或刷新角色名称与白话简介。',
            )
            if (继续 === false) return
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
                    let 继续 = await 确认AI配置或继续(
                      '新建角色',
                      '配置 AI 后，只需写一句灵感或点击随机抽卡，就能自动生成协调的风格参数、标签名与白话简介。',
                    )
                    if (继续 === false) return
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

    let 分组列表 = 格式化理论参数分组(角色.styleParams)
    let 内容节点 =
      分组列表.length > 0
        ? 创建元素('div', {
            style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' },
            children: 分组列表.map((分组) =>
              创建元素('div', {
                style: {
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: 'var(--圆角-中)',
                  border: '1px solid var(--边框颜色)',
                  background: 'var(--背景颜色)',
                },
                children: [
                  创建元素('div', {
                    textContent: 分组.理论,
                    style: { fontSize: '12px', fontWeight: '600', color: 'var(--文字颜色)' },
                  }),
                  创建元素('div', {
                    style: { display: 'flex', flexWrap: 'wrap', gap: '5px' },
                    children: 分组.标签列表.map((文本) =>
                      创建元素('span', {
                        textContent: 文本,
                        style: {
                          fontSize: '11px',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          border: '1px solid var(--边框颜色)',
                          background: 'var(--面板背景颜色)',
                          color: 'var(--次要文字颜色)',
                        },
                      }),
                    ),
                  }),
                ],
              }),
            ),
          })
        : 创建元素('div', {
            textContent: '所有参数均留空，写作时将全部交由 AI 模型自主决定。',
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
          textContent: '风格参数',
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
              点击处理函数: async (): Promise<void> => {
                let 继续 = await 确认AI配置或继续(
                  '添加参考例句',
                  '配置 AI 后，可结合当前角色参数与已有例句一键生成贴合口吻的新例句。',
                )
                if (继续 === false) return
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

    let 试写卡片 = 创建AI主导写作卡片(角色.id, 角色.name)
    容器.replaceChildren(试写卡片, 例句卡片)
  }
}
