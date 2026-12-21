import { API管理器 } from '../../global/manager/api-manager'
import { 成功提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮 } from '../general/base/base-button'
import { 自动伸缩文本框 } from '../general/form/form-textarea'

export function 创建AI主导写作卡片(角色id: string, 角色名: string): HTMLElement {
  let 任务输入 = new 自动伸缩文本框({
    占位符: `输入写作任务，让「${角色名}」直接开口表达（例如：吐槽一下周一早上的早会）...`,
    值: '',
    最小高度: '84px',
    最大高度: '180px',
    宿主样式: { width: '100%' },
  })

  let 题材选择 = 创建元素('select', {
    style: {
      padding: '6px 10px',
      borderRadius: 'var(--圆角-中)',
      border: '1px solid var(--边框颜色)',
      background: 'var(--背景颜色)',
      color: 'var(--文字颜色)',
      fontSize: '13px',
    },
    children: [
      创建元素('option', { textContent: '文章 / 短文 (article)', value: 'article' }),
      创建元素('option', { textContent: '对话回复 (dialogue)', value: 'dialogue' }),
      创建元素('option', { textContent: '改写 / 转写 (rewrite)', value: 'rewrite' }),
    ],
  })

  let 输出标题勾选 = 创建元素('input', { style: { cursor: 'pointer' } })
  输出标题勾选.type = 'checkbox'
  输出标题勾选.checked = false

  let 结果区 = 创建元素('div', { style: { display: 'none', flexDirection: 'column', gap: '8px' } })

  let 开始写作按钮 = new 主要按钮({
    文本: 'AI 主导写作',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      let task = 任务输入.获得值().trim()
      if (task === '') {
        错误提示('请先输入写作任务')
        return
      }
      let 配置结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
      if (配置结果.config === null) {
        错误提示('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
        return
      }

      开始写作按钮.设置加载中(true)
      开始写作按钮.设置文本('AI 自主写作中...')
      try {
        let kind = 题材选择.value as 'article' | 'rewrite' | 'dialogue'
        let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-write', {
          roleId: 角色id,
          task,
          kind,
          outputTitle: 输出标题勾选.checked,
          paragraphSeparator: '\n\n',
        })

        结果区.style.display = 'flex'
        结果区.replaceChildren(
          创建元素('div', {
            style: {
              padding: '12px',
              borderRadius: 'var(--圆角-中)',
              border: '1px solid var(--边框颜色)',
              background: 'var(--背景颜色)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: '14px',
              lineHeight: '1.7',
              color: 'var(--文字颜色)',
            },
            textContent: 结果.text,
          }),
          创建元素('div', {
            style: { fontSize: '12px', color: 'var(--次要文字颜色)', lineHeight: '1.5' },
            textContent: `耗时 ${(结果.elapsedMs / 1000).toFixed(1)}s · 写作说明：${结果.writingNote}`,
          }),
          创建元素('details', {
            style: {
              border: '1px solid var(--边框颜色)',
              borderRadius: 'var(--圆角-中)',
              padding: '6px 10px',
              fontSize: '12px',
            },
            children: [
              创建元素('summary', {
                textContent: `查看 AI 自主工具调用轨迹（共 ${String(结果.trajectory.length)} 步）`,
                style: { cursor: 'pointer', color: 'var(--次要文字颜色)', userSelect: 'none' },
              }),
              创建元素('div', {
                style: { marginTop: '6px', whiteSpace: 'pre-wrap', color: 'var(--次要文字颜色)', lineHeight: '1.6' },
                textContent: 结果.trajectory.join('\n'),
              }),
            ],
          }),
        )
        成功提示('写作完成')
      } catch {
        // API管理器.请求postJson并处理错误 已自动弹出错误提示
      } finally {
        开始写作按钮.设置加载中(false)
        开始写作按钮.设置文本('AI 主导写作')
      }
    },
  })

  return 创建元素('div', {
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
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        },
        children: [
          创建元素('div', {
            style: { display: 'flex', flexDirection: 'column', gap: '2px' },
            children: [
              创建元素('h3', { textContent: 'AI 主导写作', style: { margin: '0', fontSize: '15px' } }),
              创建元素('span', {
                textContent: '由模型自主调度语言学工具构建 IR 并成文（未设定参数将由模型临场决定）',
                style: { fontSize: '12px', color: 'var(--次要文字颜色)' },
              }),
            ],
          }),
        ],
      }),
      任务输入,
      创建元素('div', {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        },
        children: [
          创建元素('div', {
            style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
            children: [
              题材选择,
              创建元素('label', {
                style: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', cursor: 'pointer' },
                children: [输出标题勾选, 创建元素('span', { textContent: '输出标题' })],
              }),
            ],
          }),
          开始写作按钮,
        ],
      }),
      结果区,
    ],
  })
}
