import { 创建元素 } from '../../global/tools/create-element'
import { 复选框 } from '../general/form/form-checkbox'
import { 数字输入框 } from '../general/form/form-input'
import { 普通下拉框, type 选项类型 } from '../general/form/form-select'

export function 构造枚举选项(列表: readonly string[]): 选项类型[] {
  return [{ 值: '', 文本: '默认' }, ...列表.map((项) => ({ 值: 项, 文本: 项 === '' ? '无（不加标点）' : 项 }))]
}

export function 构造布尔选项(): 选项类型[] {
  return [
    { 值: '', 文本: '默认' },
    { 值: 'true', 文本: '是' },
    { 值: 'false', 文本: '否' },
  ]
}

export function 解析布尔下拉值(值: string): boolean | undefined {
  return 值 === '' ? undefined : 值 === 'true'
}

export function 格式化布尔下拉值(值: boolean | undefined): string {
  return 值 === undefined ? '' : 值 ? 'true' : 'false'
}

export function 创建枚举下拉(选项列表: readonly string[], 初始值?: string): 普通下拉框 {
  return new 普通下拉框({ 选项列表: 构造枚举选项(选项列表), 值: 初始值 ?? '', 宿主样式: { width: '100%' } })
}

export function 创建布尔下拉(初始值: boolean | undefined): 普通下拉框 {
  return new 普通下拉框({ 选项列表: 构造布尔选项(), 值: 格式化布尔下拉值(初始值), 宿主样式: { width: '100%' } })
}

export function 创建数字输入(
  占位符: string,
  初始值: number | null,
  最小值: number,
  最大值: number,
  步长: number,
): 数字输入框 {
  return new 数字输入框({ 占位符, 值: 初始值, 最小值, 最大值, 步长, 宿主样式: { width: '100%' } })
}

export function 创建多选组<T extends string>(
  选项列表: readonly T[],
  初始选中?: readonly T[],
): { 容器: HTMLDivElement; 获得选中: () => T[] | undefined; 设置选中: (选中?: readonly T[]) => void } {
  let 控件映射 = new Map<T, 复选框>()
  let 容器 = 创建元素('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px 14px', paddingTop: '4px' } })
  for (let 项 of 选项列表) {
    let 控件 = new 复选框({ 标签: 项, 值: 初始选中?.includes(项) ?? false })
    控件映射.set(项, 控件)
    容器.appendChild(控件)
  }
  return {
    容器,
    获得选中: (): T[] | undefined => {
      let 选中: T[] = []
      for (let [项, 控件] of 控件映射.entries()) {
        if (控件.获得值()) 选中.push(项)
      }
      return 选中.length > 0 ? 选中 : undefined
    },
    设置选中: (选中?: readonly T[]): void => {
      for (let [项, 控件] of 控件映射.entries()) {
        控件.设置值(选中?.includes(项) ?? false)
      }
    },
  }
}

export function 包裹字段(标题: string, 控件: HTMLElement): HTMLElement {
  return 创建元素('label', {
    style: { display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' },
    children: [创建元素('span', { textContent: 标题, style: { color: 'var(--次要文字颜色)' } }), 控件],
  })
}

export function 两列网格(子元素: HTMLElement[]): HTMLElement {
  return 创建元素('div', {
    style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' },
    children: 子元素,
  })
}

export function 构建理论折叠块(标题: string, 内容: HTMLElement): HTMLElement {
  return 创建元素('details', {
    style: { border: '1px solid var(--边框颜色)', borderRadius: 'var(--圆角-中)', padding: '8px 10px' },
    children: [
      创建元素('summary', {
        textContent: 标题,
        style: { cursor: 'pointer', fontSize: '13px', fontWeight: '600', color: 'var(--文字颜色)', userSelect: 'none' },
      }),
      创建元素('div', { style: { marginTop: '10px' }, children: [内容] }),
    ],
  })
}

export function 解析枚举值<T extends string>(原始: string, 合法列表: readonly T[]): T | undefined {
  if (原始 === '') return undefined
  return 合法列表.find((项) => 项 === 原始)
}
