import { 文风角色摘要, 示例池条目 } from '../../../model/style/style-corpus'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 普通输入框 } from '../general/form/form-input'
import { 打开导入文章弹窗, 打开添加示例弹窗 } from './style-add-examples-modal'
import { 打开例句编辑弹窗 } from './style-modals'

export function 构建示例池卡片(参数: {
  role: 文风角色摘要
  examples: 示例池条目[]
  刷新列表: () => Promise<void>
}): HTMLElement {
  let { role, examples, 刷新列表 } = 参数

  if (examples.length === 0) {
    return 创建元素('div', {
      style: {
        padding: 'var(--间距-6)',
        background: 'var(--卡片背景颜色)',
        border: '1px dashed var(--边框颜色)',
        borderRadius: 'var(--圆角-大)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 'var(--间距-3)',
      },
      children: [
        创建元素('strong', { textContent: '还没有例句' }),
        创建元素('p', {
          textContent:
            '点击下方「+ 添加例句」可以手填多条句子，也可以点「AI 生成」或「批量生成」，按角色说明冷启动出第一批例句。',
          style: { margin: '0', maxWidth: '460px', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
        }),
        创建元素('div', {
          style: { display: 'flex', gap: 'var(--间距-2)', flexWrap: 'wrap' },
          children: [
            new 主要按钮({ 文本: '+ 添加例句', 点击处理函数: (): void => 打开添加示例弹窗(role, 刷新列表) }),
            new 普通按钮({ 文本: '导入文章', 点击处理函数: (): void => 打开导入文章弹窗(role, 刷新列表) }),
          ],
        }),
      ],
    })
  }

  let 搜索框 = new 普通输入框({ 占位符: '按例句内容搜索...', 宿主样式: { width: '100%' } })
  let 列表容器 = 创建元素('div', {
    style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-2)', maxHeight: '480px', overflowY: 'auto' },
  })

  let 渲染列表 = (): void => {
    let 关键词 = 搜索框.获得值().trim().toLowerCase()
    let 匹配列表 =
      关键词 === '' ? examples : examples.filter((项): boolean => 项.content.toLowerCase().includes(关键词))
    if (匹配列表.length === 0) {
      列表容器.replaceChildren(
        创建元素('div', {
          textContent: '没有匹配的例句。',
          style: { color: 'var(--次要文字颜色)', fontSize: 'var(--字号-小)', padding: 'var(--间距-3) 0' },
        }),
      )
      return
    }
    列表容器.replaceChildren(...匹配列表.map((条目): HTMLElement => 构建示例条目节点(条目, 刷新列表)))
  }

  搜索框.监听发出事件('输入', (): void => 渲染列表())
  渲染列表()

  return 创建元素('div', {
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
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--间距-2)',
        },
        children: [
          创建元素('strong', { textContent: `例句（共 ${examples.length} 条，启用 ${role.enabledCount} 条）` }),
          创建元素('div', {
            style: { display: 'flex', gap: 'var(--间距-2)', flexWrap: 'wrap' },
            children: [
              new 主要按钮({
                文本: '+ 添加例句',
                尺寸: '紧凑',
                点击处理函数: (): void => 打开添加示例弹窗(role, 刷新列表),
              }),
              new 普通按钮({
                文本: '导入文章',
                尺寸: '紧凑',
                点击处理函数: (): void => 打开导入文章弹窗(role, 刷新列表),
              }),
            ],
          }),
        ],
      }),
      搜索框,
      列表容器,
    ],
  })
}

function 构建示例条目节点(条目: 示例池条目, 刷新列表: () => Promise<void>): HTMLElement {
  return 创建元素('div', {
    style: {
      padding: 'var(--间距-2) var(--间距-3)',
      border: '1px solid var(--边框颜色)',
      borderRadius: 'var(--圆角-中)',
      background: 条目.enabled === true ? 'var(--主要背景颜色)' : 'var(--禁用背景)',
      opacity: 条目.enabled === true ? '1' : '0.65',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--间距-2)',
    },
    children: [
      创建元素('div', { textContent: 条目.content, style: { whiteSpace: 'pre-wrap', lineHeight: '1.5' } }),
      创建元素('div', {
        style: {
          display: 'flex',
          justifyContent: 条目.enabled === false ? 'space-between' : 'flex-end',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--间距-2)',
        },
        children: [
          ...(条目.enabled === false
            ? [
                创建元素('span', {
                  textContent: '已停用',
                  style: { fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
                }),
              ]
            : []),
          创建元素('div', {
            style: { display: 'flex', gap: 'var(--间距-1)' },
            children: [
              new 普通按钮({
                文本: 条目.enabled === true ? '停用' : '启用',
                尺寸: '紧凑',
                点击处理函数: async (): Promise<void> => {
                  await API管理器.请求postJson并处理错误('/api/project/style/example-update', {
                    exampleId: 条目.id,
                    content: 条目.content,
                    enabled: 条目.enabled === false,
                  })
                  await 刷新列表()
                },
              }),
              new 普通按钮({
                文本: '编辑',
                尺寸: '紧凑',
                点击处理函数: (): void => {
                  打开例句编辑弹窗(条目.content, async (新内容: string): Promise<void> => {
                    await API管理器.请求postJson并处理错误('/api/project/style/example-update', {
                      exampleId: 条目.id,
                      content: 新内容,
                      enabled: 条目.enabled,
                    })
                    await 刷新列表()
                  })
                },
              }),
              new 普通按钮({
                文本: '删除',
                尺寸: '紧凑',
                点击处理函数: async (): Promise<void> => {
                  let 确认 = await 显示确认对话框('确定要删除这条例句吗？')
                  if (确认 === false) return
                  await API管理器.请求postJson并处理错误('/api/project/style/example-delete', { exampleId: 条目.id })
                  await 刷新列表()
                },
              }),
            ],
          }),
        ],
      }),
    ],
  })
}
