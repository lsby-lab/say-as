import { 创建元素 } from '../../global/tools/create-element'
import { 滚动容器 } from '../general/base/scroll-container'
import { 绑定工作台拖拽, type 演化快照, type 演化数组项 } from './writing-debug-config'

export function 组装文件树面板(
  文件树区: HTMLElement,
  新建按钮: HTMLElement,
  新建区: HTMLElement,
  文件树容器: HTMLElement,
): void {
  let 树滚动 = new 滚动容器()
  树滚动.className = 'tree-scroll'
  树滚动.replaceChildren(文件树容器)
  文件树区.replaceChildren(
    创建元素('div', { className: 'pane-title', children: [创建元素('span', { textContent: '任务与快照' }), 新建按钮] }),
    新建区,
    树滚动,
  )
}

export function 组装工作台主区(选项: {
  文件树区: HTMLElement
  代码编辑器: HTMLElement
  预览区: HTMLElement
  预览内容: HTMLElement
  底部区: HTMLElement
  底部Tab栏: HTMLElement
  底部内容: HTMLElement
  右侧区: HTMLElement
  活动栏: HTMLElement
}): HTMLElement {
  let 预览滚动 = new 滚动容器()
  预览滚动.className = 'preview-scroll'
  预览滚动.replaceChildren(选项.预览内容)
  选项.预览区.replaceChildren(创建元素('div', { className: 'preview-head', textContent: '正文预览' }), 预览滚动)

  let 底部滚动 = new 滚动容器()
  底部滚动.className = 'preview-scroll'
  底部滚动.replaceChildren(选项.底部内容)
  选项.底部区.replaceChildren(选项.底部Tab栏, 底部滚动)

  let 左分割线 = 创建元素('div', { className: 'resizer-v' })
  let 中分割线 = 创建元素('div', { className: 'resizer-v' })
  let 底分割线 = 创建元素('div', { className: 'resizer-h' })
  let 右分割线 = 创建元素('div', { className: 'resizer-v' })

  绑定工作台拖拽(左分割线, 中分割线, 底分割线, 右分割线, 选项.文件树区, 选项.预览区, 选项.底部区, 选项.右侧区)

  let 中间竖排 = 创建元素('div', {
    className: 'center-split',
    children: [
      创建元素('div', {
        className: 'editor-pane',
        children: [创建元素('div', { className: 'editor-col', children: 选项.代码编辑器 }), 中分割线, 选项.预览区],
      }),
      底分割线,
      选项.底部区,
    ],
  })

  return 创建元素('div', {
    className: 'workbench',
    children: [选项.活动栏, 选项.文件树区, 左分割线, 中间竖排, 右分割线, 选项.右侧区],
  })
}

export type 底部视图 = '演化参数' | '原始日志'

export function 创建对比块视图(左标题: string, 左内容: string, 右标题: string, 右内容: string): HTMLElement {
  let 块 = (标题: string, 内容: string): HTMLElement =>
    创建元素('div', {
      className: 'diff-block',
      children: [
        创建元素('div', { className: 'diff-label', textContent: 标题 }),
        创建元素('div', { textContent: 内容 }),
      ],
    })
  return 创建元素('div', { className: 'diff-box', children: [块(左标题, 左内容), 块(右标题, 右内容)] })
}

export function 创建底部Tab栏(按钮表: Map<底部视图, HTMLButtonElement>, 切换: (视图: 底部视图) => void): HTMLElement {
  return 创建元素('div', {
    className: 'pane-tabs',
    children: (['演化参数', '原始日志'] as const).map((视图) => {
      let 按钮 = 创建元素('button', {
        type: 'button',
        className: 'pane-tab',
        textContent: 视图,
        onclick: (): void => 切换(视图),
      })
      按钮表.set(视图, 按钮)
      return 按钮
    }),
  })
}

function 提取提示字段(prompt: string, 前缀: string): string {
  let 行 = prompt.split('\n').find((s) => s.startsWith(前缀))
  return 行 === undefined ? '' : 行.slice(前缀.length).trim()
}

export function 渲染底栏面板内容(
  视图: 底部视图,
  Tab按钮们: ReadonlyMap<底部视图, HTMLButtonElement>,
  内容容器: HTMLElement,
  当前快照: 演化快照 | undefined,
): void {
  for (let [项, 按钮] of Tab按钮们.entries()) {
    按钮.dataset['active'] = String(项 === 视图)
  }
  if (视图 === '原始日志') {
    内容容器.replaceChildren(
      创建对比块视图('本次提问', 当前快照?.prompt ?? '暂无', '模型原始返回', 当前快照?.rawReply ?? '暂无'),
    )
    return
  }
  if (当前快照 === undefined) {
    内容容器.textContent = '暂无演化参数'
    return
  }
  let 理论 = 提取提示字段(当前快照.prompt, '注入理论/风格参数：')
  let 指令 = 提取提示字段(当前快照.prompt, '额外指令：')
  let 范围 = 提取提示字段(当前快照.prompt, '本次只修改')
  let 参数文本 = [
    `当前节点：${当前快照.id}`,
    `父节点：${当前快照.parentId ?? '无（根节点）'}`,
    `演化动作：${当前快照.标签}`,
    `作用范围：${范围 === '' ? '全篇' : 范围}`,
    ...(理论 === '' ? [] : [`注入理论：${理论}`]),
    ...(指令 === '' ? [] : [`额外指令：${指令}`]),
    `时间：${当前快照.时间}`,
  ].join('\n')
  内容容器.replaceChildren(创建对比块视图('演化参数', 参数文本, '数组规模', `${String(当前快照.items.length)} 块`))
}

export function 创建设置浮层内容(选项: {
  AI选择框: HTMLSelectElement
  温度输入: HTMLInputElement
  TopP输入: HTMLInputElement
  MaxTokens输入: HTMLInputElement
  思考强度选择: HTMLSelectElement
  关闭: () => void
}): HTMLElement {
  let 关闭按钮 = 创建元素('button', { type: 'button', className: 'mini-btn', textContent: '关闭', onclick: 选项.关闭 })
  return 创建元素('div', {
    className: 'settings-modal',
    onclick: (事件): void => 事件.stopPropagation(),
    children: [
      创建元素('div', {
        className: 'settings-head',
        children: [创建元素('span', { textContent: '模型设置' }), 关闭按钮],
      }),
      创建元素('div', {
        className: 'field',
        children: [创建元素('label', { textContent: '调试模型' }), 选项.AI选择框],
      }),
      创建元素('div', {
        className: 'params-grid',
        children: [
          ['temperature', 选项.温度输入],
          ['top_p', 选项.TopP输入],
          ['max_tokens', 选项.MaxTokens输入],
          ['reasoning_effort', 选项.思考强度选择],
        ].map(([标题, 控件]) =>
          创建元素('div', { className: 'field', children: [创建元素('label', { textContent: String(标题) }), 控件] }),
        ),
      }),
    ],
  })
}

export function 格式化预览文本(
  快照: 演化快照 | undefined,
  已手动编辑: boolean,
  拍平: (items: readonly 演化数组项[]) => string,
  数组: readonly 演化数组项[],
): string {
  let 展示 = 已手动编辑 === false && 快照?.text !== null && 快照?.text !== undefined ? 快照.text : 拍平(数组)
  return 展示 === '' ? '暂无可预览内容' : 展示
}
