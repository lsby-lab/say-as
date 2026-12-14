import { 例句来源类型, 文风角色摘要, 示例池条目 } from '../../../model/style/style-corpus'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框, 显示输入对话框 } from '../../global/manager/dialog-manager'
import { 成功提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 打开导入文章弹窗, 打开添加示例弹窗 } from './style-add-examples-modal'

export type 来源筛选 = '全部' | 例句来源类型

export function 构建示例池卡片(参数: {
  role: 文风角色摘要
  examples: 示例池条目[]
  当前筛选: 来源筛选
  切换筛选: (新筛选: 来源筛选) => void
  刷新列表: () => Promise<void>
}): HTMLElement {
  let { role, examples, 当前筛选, 切换筛选, 刷新列表 } = 参数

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
        创建元素('strong', { textContent: '示例池还是空的' }),
        创建元素('p', {
          textContent:
            '点击下方「+ 添加示例」可以手填多条句子，也可以点「AI 生成」或「批量生成」，按角色说明冷启动出第一批例句。',
          style: { margin: '0', maxWidth: '460px', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
        }),
        创建元素('div', {
          style: { display: 'flex', gap: 'var(--间距-2)', flexWrap: 'wrap' },
          children: [
            new 主要按钮({ 文本: '+ 添加示例', 点击处理函数: (): void => 打开添加示例弹窗(role, 刷新列表) }),
            new 普通按钮({ 文本: '导入文章（自动切分）', 点击处理函数: (): void => 打开导入文章弹窗(role, 刷新列表) }),
          ],
        }),
      ],
    })
  }

  let 筛选按钮组: 来源筛选[] = ['全部', '原始语料', 'AI扩写', '手动添加']
  let 筛选栏 = 创建元素('div', {
    style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--间距-2)', alignItems: 'center' },
    children: 筛选按钮组.map((项): HTMLElement => {
      return new 普通按钮({
        文本: 项,
        尺寸: '紧凑',
        ...(当前筛选 === 项 ? { 元素样式: { borderColor: 'var(--主色调)', background: 'var(--选中背景颜色)' } } : {}),
        点击处理函数: (): void => 切换筛选(项),
      })
    }),
  })

  let 过滤后 = 当前筛选 === '全部' ? examples : examples.filter((项): boolean => 项.sourceType === 当前筛选)

  let 列表节点 =
    过滤后.length === 0
      ? [
          创建元素('div', {
            textContent: '当前筛选下没有例句。',
            style: { color: 'var(--次要文字颜色)', fontSize: 'var(--字号-小)', padding: 'var(--间距-3) 0' },
          }),
        ]
      : 过滤后.map((条目): HTMLElement => 构建示例条目节点(条目, 刷新列表))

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
          创建元素('strong', { textContent: `示例池（共 ${examples.length} 条，启用 ${role.enabledCount} 条）` }),
          创建元素('div', {
            style: { display: 'flex', gap: 'var(--间距-2)', flexWrap: 'wrap' },
            children: [
              new 主要按钮({
                文本: '+ 添加示例',
                尺寸: '紧凑',
                点击处理函数: (): void => 打开添加示例弹窗(role, 刷新列表),
              }),
              new 普通按钮({
                文本: '导入文章（自动切分）',
                尺寸: '紧凑',
                点击处理函数: (): void => 打开导入文章弹窗(role, 刷新列表),
              }),
              new 普通按钮({
                文本: '清空 AI 扩写',
                尺寸: '紧凑',
                点击处理函数: async (): Promise<void> => {
                  let 确认 = await 显示确认对话框('确定清空当前角色的所有 AI 扩写例句吗？原始语料与手动例句会保留。')
                  if (确认 === false) return
                  await API管理器.请求postJson并处理错误('/api/project/style/example-clear-ai', { roleId: role.id })
                  成功提示('已清空 AI 扩写例句')
                  await 刷新列表()
                },
              }),
            ],
          }),
        ],
      }),
      筛选栏,
      创建元素('div', {
        style: {
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--间距-2)',
          maxHeight: '480px',
          overflowY: 'auto',
        },
        children: 列表节点,
      }),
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
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--间距-2)',
        },
        children: [
          创建元素('span', {
            textContent: `${条目.sourceType}${条目.enabled === false ? ' · 已停用' : ''}`,
            style: { fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
          }),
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
                点击处理函数: async (): Promise<void> => {
                  let 新内容 = await 显示输入对话框('编辑例句内容：', 条目.content)
                  if (新内容 === null || 新内容.trim() === '') return
                  await API管理器.请求postJson并处理错误('/api/project/style/example-update', {
                    exampleId: 条目.id,
                    content: 新内容.trim(),
                    enabled: 条目.enabled,
                  })
                  await 刷新列表()
                },
              }),
              new 普通按钮({
                文本: '删除',
                尺寸: '紧凑',
                点击处理函数: async (): Promise<void> => {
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
