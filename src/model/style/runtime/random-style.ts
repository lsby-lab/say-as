import {
  信息结构理论参数Schema,
  信息裁剪理论参数Schema,
  修辞扩展理论参数Schema,
  内容理论参数Schema,
  理论参数集Schema,
  礼貌理论参数Schema,
  言语行为理论参数Schema,
  评价理论参数Schema,
  词汇映射理论参数Schema,
  话语理论参数Schema,
  语域理论参数Schema,
  韵律封装理论参数Schema,
  type 理论参数集配置,
} from '@lsby/writing-style-benchmark-ir-pipeline'
import { 可选风格参数V3Schema, type 可选风格参数V3 } from '../style-role-contract'

function 随机选择<T>(列表: readonly T[]): T {
  let 索引 = Math.floor(Math.random() * 列表.length)
  let 选中 = 列表[索引]
  if (选中 === undefined) {
    throw new Error('随机选项列表不能为空')
  }
  return 选中
}

function 随机整数(最小: number, 最大: number): number {
  return Math.floor(Math.random() * (最大 - 最小 + 1)) + 最小
}

function 保留两位小数(值: number): number {
  return Math.round(值 * 100) / 100
}

/** 供前端表单直接渲染的参数选项字典，均直接从各理论 Zod Schema 提取。 */
export let 风格参数选项字典 = {
  语域: { 语式媒介: 语域理论参数Schema.shape.语式媒介.options },
  内容: { 事件颗粒度: 内容理论参数Schema.shape.事件颗粒度.options },
  话语: {
    叙事推进偏好: 话语理论参数Schema.shape.叙事推进偏好.options,
    段落合并倾向: 话语理论参数Schema.shape.段落合并倾向.options,
  },
  礼貌: { 缓冲倾向: 礼貌理论参数Schema.shape.缓冲倾向.options },
  行为: {
    语力偏好: 言语行为理论参数Schema.shape.语力偏好.options,
    情绪波动幅度: 言语行为理论参数Schema.shape.情绪波动幅度.options,
    允许行为列表: ['断言', '质问', '祈使', '感叹', '反讽'] as const,
  },
  评价: {
    默认介入倾向: 评价理论参数Schema.shape.默认介入倾向.options,
    修饰克制度: 评价理论参数Schema.shape.修饰克制度.options,
    评价密度: 评价理论参数Schema.shape.评价密度.options,
  },
  裁剪: {
    省略倾向: 信息裁剪理论参数Schema.shape.省略倾向.options,
    句法合并倾向: 信息裁剪理论参数Schema.shape.句法合并倾向.options,
  },
  扩展: {
    扩展强度: 修辞扩展理论参数Schema.shape.扩展强度.options,
    偏好扩展方向: 修辞扩展理论参数Schema.shape.偏好扩展方向.options,
    允许卫星类型: ['详述细化', '心理推演', '背景补全', '现场环境', '让步考量'] as const,
  },
  结构: { 焦点约束倾向: 信息结构理论参数Schema.shape.焦点约束倾向.options },
  词汇: {
    语域倾向: 词汇映射理论参数Schema.shape.语域倾向.options,
    虚词密度倾向: 词汇映射理论参数Schema.shape.虚词密度倾向.options,
  },
  韵律: {
    句长倾向: 韵律封装理论参数Schema.shape.句长倾向.options,
    停顿节奏倾向: 韵律封装理论参数Schema.shape.停顿节奏倾向.options,
    音步偏好: 韵律封装理论参数Schema.shape.音步偏好.options,
    语气助词补偿: 韵律封装理论参数Schema.shape.语气助词补偿.options,
  },
} as const

let 句长区间基准表: Record<(typeof 风格参数选项字典.韵律.句长倾向)[number], [number, number]> = {
  极短碎句: [4, 10],
  短句为主: [8, 18],
  长短交错: [10, 28],
  绵密长句: [18, 40],
}

export function 按句长倾向生成区间(句长倾向: (typeof 风格参数选项字典.韵律.句长倾向)[number]): [number, number] {
  let [基准最小, 基准最大] = 句长区间基准表[句长倾向]
  let 最小 = Math.max(3, 基准最小 + 随机整数(-2, 2))
  let 最大 = Math.max(最小 + 4, 基准最大 + 随机整数(-3, 4))
  return [最小, 最大]
}

/**
 * 按「确定度」（0 ~ 1）随机抽取一套覆盖部分或全部理论分组的风格参数：
 * 确定度越高，锁定的参数越多、人设越固定；确定度越低，留空交由模型自由发挥的参数越多。
 */
export function 生成随机风格参数(确定度: number = 0.5): 可选风格参数V3 {
  let 裁剪确定度 = Math.max(0, Math.min(1, 确定度))
  if (裁剪确定度 === 0) return {}

  let 句长倾向 = 随机选择(风格参数选项字典.韵律.句长倾向)
  let 权力差 = 保留两位小数(Math.random() * 2 - 1)
  let 社交距离 = 保留两位小数(Math.random())

  let 候选条目: [string, Record<string, unknown>][] = [
    ['语域', { 权力差, 社交距离, 语式媒介: 随机选择(风格参数选项字典.语域.语式媒介) }],
    [
      '内容',
      { 事件颗粒度: 随机选择(风格参数选项字典.内容.事件颗粒度), 闲笔数量区间: 随机选择([true, false]) ? [1, 2] : null },
    ],
    [
      '话语',
      {
        叙事推进偏好: 随机选择(风格参数选项字典.话语.叙事推进偏好),
        段落合并倾向: 随机选择(风格参数选项字典.话语.段落合并倾向),
      },
    ],
    ['礼貌', { 缓冲倾向: 随机选择(风格参数选项字典.礼貌.缓冲倾向) }],
    [
      '行为',
      {
        语力偏好: 随机选择(风格参数选项字典.行为.语力偏好),
        情绪波动幅度: 随机选择(风格参数选项字典.行为.情绪波动幅度),
      },
    ],
    [
      '评价',
      {
        默认介入倾向: 随机选择(风格参数选项字典.评价.默认介入倾向),
        修饰克制度: 随机选择(风格参数选项字典.评价.修饰克制度),
        评价密度: 随机选择(风格参数选项字典.评价.评价密度),
      },
    ],
    [
      '裁剪',
      {
        省略倾向: 随机选择(风格参数选项字典.裁剪.省略倾向),
        句法合并倾向: 随机选择(风格参数选项字典.裁剪.句法合并倾向),
      },
    ],
    [
      '扩展',
      {
        扩展强度: 随机选择(风格参数选项字典.扩展.扩展强度),
        偏好扩展方向: 随机选择(风格参数选项字典.扩展.偏好扩展方向),
      },
    ],
    ['结构', { 焦点约束倾向: 随机选择(风格参数选项字典.结构.焦点约束倾向) }],
    [
      '词汇',
      {
        语域倾向: 随机选择(风格参数选项字典.词汇.语域倾向),
        虚词密度倾向: 随机选择(风格参数选项字典.词汇.虚词密度倾向),
      },
    ],
    [
      '韵律',
      {
        句长倾向,
        停顿节奏倾向: 随机选择(风格参数选项字典.韵律.停顿节奏倾向),
        音步偏好: 随机选择(风格参数选项字典.韵律.音步偏好),
        典型句长区间: 按句长倾向生成区间(句长倾向),
        语气助词补偿: 随机选择(风格参数选项字典.韵律.语气助词补偿),
      },
    ],
  ]

  let 结果: Record<string, Record<string, unknown>> = {}
  let 全部扁平键: { 组名: string; 字段名: string; 值: unknown }[] = []

  for (let [组名, 字段表] of 候选条目) {
    let 保留组: Record<string, unknown> = {}
    for (let [字段名, 值] of Object.entries(字段表)) {
      全部扁平键.push({ 组名, 字段名, 值 })
      if (Math.random() < 裁剪确定度) {
        保留组[字段名] = 值
      }
    }
    if (Object.keys(保留组).length > 0) {
      结果[组名] = 保留组
    }
  }

  // 若确定度 > 0 但随机筛选恰好全空，则至少保底保留 1 个随机维度
  if (Object.keys(结果).length === 0 && 全部扁平键.length > 0) {
    let 保底 = 随机选择(全部扁平键)
    结果[保底.组名] = { [保底.字段名]: 保底.值 }
  }

  return 规范化可选风格参数(可选风格参数V3Schema.parse(结果))
}

/** 将用户部分填写的风格参数清理空对象后序列化校验。 */
export function 规范化可选风格参数(原始: 可选风格参数V3): 可选风格参数V3 {
  let 清理对象 = <T extends Record<string, unknown>>(obj: T | undefined): T | undefined => {
    if (obj === undefined) return undefined
    let 条目 = Object.entries(obj).filter(([, 值]) => 值 !== undefined && 值 !== '')
    if (条目.length === 0) return undefined
    return Object.fromEntries(条目) as T
  }

  let 整理后: 可选风格参数V3 = {}

  let 语域 = 清理对象(原始.语域)
  if (语域 !== undefined) 整理后.语域 = 语域
  let 内容 = 清理对象(原始.内容)
  if (内容 !== undefined) 整理后.内容 = 内容
  let 话语 = 清理对象(原始.话语)
  if (话语 !== undefined) 整理后.话语 = 话语
  let 礼貌 = 清理对象(原始.礼貌)
  if (礼貌 !== undefined) 整理后.礼貌 = 礼貌
  let 行为 = 清理对象(原始.行为)
  if (行为 !== undefined) 整理后.行为 = 行为
  let 评价 = 清理对象(原始.评价)
  if (评价 !== undefined) 整理后.评价 = 评价
  let 裁剪 = 清理对象(原始.裁剪)
  if (裁剪 !== undefined) 整理后.裁剪 = 裁剪
  let 扩展 = 清理对象(原始.扩展)
  if (扩展 !== undefined) 整理后.扩展 = 扩展
  let 结构 = 清理对象(原始.结构)
  if (结构 !== undefined) 整理后.结构 = 结构
  let 词汇 = 清理对象(原始.词汇)
  if (词汇 !== undefined) 整理后.词汇 = 词汇
  let 韵律 = 清理对象(原始.韵律)
  if (韵律 !== undefined) 整理后.韵律 = 韵律

  return 整理后
}

/** 嵌套合并风格参数补丁，保留未覆盖的同组子字段。 */
export function 合并风格参数(基础: 可选风格参数V3, 补丁: 可选风格参数V3): 可选风格参数V3 {
  return {
    ...基础,
    ...补丁,
    ...(基础.语域 !== undefined || 补丁.语域 !== undefined
      ? { 语域: { ...(基础.语域 ?? {}), ...(补丁.语域 ?? {}) } }
      : {}),
    ...(基础.内容 !== undefined || 补丁.内容 !== undefined
      ? { 内容: { ...(基础.内容 ?? {}), ...(补丁.内容 ?? {}) } }
      : {}),
    ...(基础.话语 !== undefined || 补丁.话语 !== undefined
      ? { 话语: { ...(基础.话语 ?? {}), ...(补丁.话语 ?? {}) } }
      : {}),
    ...(基础.礼貌 !== undefined || 补丁.礼貌 !== undefined
      ? { 礼貌: { ...(基础.礼貌 ?? {}), ...(补丁.礼貌 ?? {}) } }
      : {}),
    ...(基础.行为 !== undefined || 补丁.行为 !== undefined
      ? { 行为: { ...(基础.行为 ?? {}), ...(补丁.行为 ?? {}) } }
      : {}),
    ...(基础.评价 !== undefined || 补丁.评价 !== undefined
      ? { 评价: { ...(基础.评价 ?? {}), ...(补丁.评价 ?? {}) } }
      : {}),
    ...(基础.裁剪 !== undefined || 补丁.裁剪 !== undefined
      ? { 裁剪: { ...(基础.裁剪 ?? {}), ...(补丁.裁剪 ?? {}) } }
      : {}),
    ...(基础.扩展 !== undefined || 补丁.扩展 !== undefined
      ? { 扩展: { ...(基础.扩展 ?? {}), ...(补丁.扩展 ?? {}) } }
      : {}),
    ...(基础.结构 !== undefined || 补丁.结构 !== undefined
      ? { 结构: { ...(基础.结构 ?? {}), ...(补丁.结构 ?? {}) } }
      : {}),
    ...(基础.词汇 !== undefined || 补丁.词汇 !== undefined
      ? { 词汇: { ...(基础.词汇 ?? {}), ...(补丁.词汇 ?? {}) } }
      : {}),
    ...(基础.韵律 !== undefined || 补丁.韵律 !== undefined
      ? { 韵律: { ...(基础.韵律 ?? {}), ...(补丁.韵律 ?? {}) } }
      : {}),
  }
}

function 转换可空理论块<T extends Record<string, unknown>>(
  原始: Record<string, unknown> | undefined,
  字段列表: readonly (keyof T)[],
): T | null {
  if (原始 === undefined) return null
  let 存在非空字段 = false
  let 结果: Record<string, unknown> = {}
  for (let 字段 of 字段列表) {
    let 键 = String(字段)
    let 值 = 原始[键]
    if (值 !== undefined) {
      结果[键] = 值
      存在非空字段 = true
    } else {
      结果[键] = null
    }
  }
  return 存在非空字段 ? (结果 as T) : null
}

/**
 * 将角色配置的可选风格参数转换为 ir-pipeline 0.7.0 要求的显式可空理论参数集：
 * 未填的理论块或字段一律置为 null，交由写作模型自主决定。
 */
export function 构建IR理论参数集(可选参数?: 可选风格参数V3): 理论参数集配置 {
  let 可选 = 可选参数 ?? {}
  return 理论参数集Schema.parse({
    语域: 转换可空理论块(可选.语域, ['权力差', '社交距离', '语式媒介']),
    内容: 转换可空理论块(
      可选.内容 !== undefined
        ? {
            ...可选.内容,
            ...(可选.内容.闲笔数量区间 !== undefined
              ? { 闲笔数量区间: 可选.内容.闲笔数量区间 === null ? null : [...可选.内容.闲笔数量区间] }
              : {}),
          }
        : undefined,
      ['事件颗粒度', '闲笔数量区间', '转写去修辞'],
    ),
    话语: 转换可空理论块(可选.话语, ['叙事推进偏好', '段落合并倾向']),
    礼貌: 转换可空理论块(
      可选.礼貌 !== undefined
        ? {
            ...可选.礼貌,
            ...(可选.礼貌.面子威胁度权重 !== undefined ? { 面子威胁度权重: { ...可选.礼貌.面子威胁度权重 } } : {}),
          }
        : undefined,
      ['缓冲倾向', '面子威胁度权重'],
    ),
    行为: 转换可空理论块(
      可选.行为 !== undefined
        ? {
            ...可选.行为,
            ...(可选.行为.允许行为列表 !== undefined ? { 允许行为列表: [...可选.行为.允许行为列表] } : {}),
          }
        : undefined,
      ['语力偏好', '情绪波动幅度', '允许行为列表'],
    ),
    评价: 转换可空理论块(可选.评价, ['默认介入倾向', '修饰克制度', '评价密度']),
    裁剪: 转换可空理论块(可选.裁剪, ['省略倾向', '句法合并倾向']),
    扩展: 转换可空理论块(
      可选.扩展 !== undefined
        ? {
            ...可选.扩展,
            ...(可选.扩展.允许卫星类型 !== undefined ? { 允许卫星类型: [...可选.扩展.允许卫星类型] } : {}),
          }
        : undefined,
      ['扩展强度', '偏好扩展方向', '最大卫星数', '允许卫星类型'],
    ),
    结构: 转换可空理论块(可选.结构, ['焦点约束倾向']),
    词汇: 转换可空理论块(可选.词汇, ['语域倾向', '虚词密度倾向']),
    韵律: 转换可空理论块(
      可选.韵律 !== undefined
        ? {
            ...可选.韵律,
            ...(可选.韵律.典型句长区间 !== undefined ? { 典型句长区间: [...可选.韵律.典型句长区间] } : {}),
          }
        : undefined,
      ['句长倾向', '停顿节奏倾向', '音步偏好', '典型句长区间', '语气助词补偿'],
    ),
  })
}

/** 将抽取到的角色例句拼入写作任务提示中，作为模型参考语料（不作为单独的 IR 参数）。 */
export function 拼接例句参考任务(写作任务: string, 例句列表: readonly string[]): string {
  let 有效例句 = 例句列表.map((项) => 项.trim()).filter((项) => 项 !== '')
  if (有效例句.length === 0) return 写作任务
  let 例句块 = 有效例句.map((句, idx) => `${String(idx + 1)}. ${句}`).join('\n')
  return [写作任务, '', '【角色说话风格参考例句（请体会其口吻、节奏与用词习惯，勿直接照抄内容）】', 例句块].join('\n')
}
