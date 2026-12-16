import {
  信息裁剪理论参数Schema,
  内容理论参数Schema,
  礼貌理论参数Schema,
  言语行为理论参数Schema,
  评价理论参数Schema,
  词汇映射理论参数Schema,
  话语理论参数Schema,
  韵律封装理论参数Schema,
  风格参数Schema,
  默认风格参数,
  type 可选风格参数配置,
  type 风格参数配置,
} from '@lsby/writing-style-benchmark-ir-pipeline'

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
  内容: { 事件颗粒度: 内容理论参数Schema.shape.事件颗粒度.unwrap().options },
  话语: {
    叙事推进偏好: 话语理论参数Schema.shape.叙事推进偏好.unwrap().options,
    段落合并倾向: 话语理论参数Schema.shape.段落合并倾向.unwrap().options,
  },
  礼貌: { 缓冲倾向: 礼貌理论参数Schema.shape.缓冲倾向.unwrap().options },
  言语行为: {
    语力偏好: 言语行为理论参数Schema.shape.语力偏好.unwrap().options,
    情绪波动幅度: 言语行为理论参数Schema.shape.情绪波动幅度.unwrap().options,
  },
  评价: {
    默认介入倾向: 评价理论参数Schema.shape.默认介入倾向.unwrap().options,
    修饰克制度: 评价理论参数Schema.shape.修饰克制度.unwrap().options,
    评价密度: 评价理论参数Schema.shape.评价密度.unwrap().options,
  },
  裁剪: {
    省略倾向: 信息裁剪理论参数Schema.shape.省略倾向.unwrap().options,
    句法合并倾向: 信息裁剪理论参数Schema.shape.句法合并倾向.unwrap().options,
  },
  词汇: {
    语域倾向: 词汇映射理论参数Schema.shape.语域倾向.unwrap().options,
    虚词密度倾向: 词汇映射理论参数Schema.shape.虚词密度倾向.unwrap().options,
  },
  韵律: {
    句长倾向: 韵律封装理论参数Schema.shape.句长倾向.options,
    停顿节奏倾向: 韵律封装理论参数Schema.shape.停顿节奏倾向.unwrap().options,
    偏好结尾标点: 韵律封装理论参数Schema.shape.偏好结尾标点.options,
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
 * 随机抽取一套完整的风格参数（不含 AI 生成的心理与姿态描述，该字段由上层调用 AI 后补全）。
 */
export function 生成随机风格参数(已有描述 = 默认风格参数.心理与姿态描述): 风格参数配置 {
  let 句长倾向 = 随机选择(风格参数选项字典.韵律.句长倾向)
  let 权力差 = 保留两位小数(Math.random() * 2 - 1)
  let 社交距离 = 保留两位小数(Math.random())

  return 风格参数Schema.parse({
    心理与姿态描述: 已有描述,
    权力差,
    社交距离,
    内容: { 事件颗粒度: 随机选择(风格参数选项字典.内容.事件颗粒度), 允许现场闲笔: 随机选择([true, false]) },
    话语: {
      叙事推进偏好: 随机选择(风格参数选项字典.话语.叙事推进偏好),
      段落合并倾向: 随机选择(风格参数选项字典.话语.段落合并倾向),
    },
    礼貌: { 缓冲倾向: 随机选择(风格参数选项字典.礼貌.缓冲倾向) },
    言语行为: {
      语力偏好: 随机选择(风格参数选项字典.言语行为.语力偏好),
      情绪波动幅度: 随机选择(风格参数选项字典.言语行为.情绪波动幅度),
    },
    评价: {
      默认介入倾向: 随机选择(风格参数选项字典.评价.默认介入倾向),
      修饰克制度: 随机选择(风格参数选项字典.评价.修饰克制度),
      评价密度: 随机选择(风格参数选项字典.评价.评价密度),
    },
    裁剪: {
      省略倾向: 随机选择(风格参数选项字典.裁剪.省略倾向),
      句法合并倾向: 随机选择(风格参数选项字典.裁剪.句法合并倾向),
    },
    词汇: {
      语域倾向: 随机选择(风格参数选项字典.词汇.语域倾向),
      虚词密度倾向: 随机选择(风格参数选项字典.词汇.虚词密度倾向),
    },
    韵律: {
      句长倾向,
      停顿节奏倾向: 随机选择(风格参数选项字典.韵律.停顿节奏倾向),
      典型句长区间: 按句长倾向生成区间(句长倾向),
      偏好结尾标点: 随机选择(风格参数选项字典.韵律.偏好结尾标点),
    },
  })
}

/** 将用户部分填写的风格参数清理空对象后序列化校验。 */
export function 规范化可选风格参数(原始: 可选风格参数配置): 可选风格参数配置 {
  let 清理对象 = <T extends Record<string, unknown>>(obj: T | undefined): T | undefined => {
    if (obj === undefined) return undefined
    let 条目 = Object.entries(obj).filter(([, 值]) => 值 !== undefined && 值 !== '')
    if (条目.length === 0) return undefined
    return Object.fromEntries(条目) as T
  }

  let 整理后: 可选风格参数配置 = {
    ...(原始.角色名称 !== undefined && 原始.角色名称.trim() !== '' ? { 角色名称: 原始.角色名称.trim() } : {}),
    ...(原始.听话人称呼 !== undefined && 原始.听话人称呼.trim() !== '' ? { 听话人称呼: 原始.听话人称呼.trim() } : {}),
    ...(原始.心理与姿态描述 !== undefined && 原始.心理与姿态描述.trim() !== ''
      ? { 心理与姿态描述: 原始.心理与姿态描述.trim() }
      : {}),
    ...(原始.权力差 !== undefined ? { 权力差: 原始.权力差 } : {}),
    ...(原始.社交距离 !== undefined ? { 社交距离: 原始.社交距离 } : {}),
  }

  let 内容 = 清理对象(原始.内容)
  if (内容 !== undefined) 整理后.内容 = 内容
  let 话语 = 清理对象(原始.话语)
  if (话语 !== undefined) 整理后.话语 = 话语
  let 礼貌 = 清理对象(原始.礼貌)
  if (礼貌 !== undefined) 整理后.礼貌 = 礼貌
  let 言语行为 = 清理对象(原始.言语行为)
  if (言语行为 !== undefined) 整理后.言语行为 = 言语行为
  let 评价 = 清理对象(原始.评价)
  if (评价 !== undefined) 整理后.评价 = 评价
  let 裁剪 = 清理对象(原始.裁剪)
  if (裁剪 !== undefined) 整理后.裁剪 = 裁剪
  let 词汇 = 清理对象(原始.词汇)
  if (词汇 !== undefined) 整理后.词汇 = 词汇
  let 韵律 = 清理对象(原始.韵律)
  if (韵律 !== undefined) 整理后.韵律 = 韵律

  return 整理后
}

/** 嵌套合并风格参数补丁，保留未覆盖的同组子字段。 */
export function 合并风格参数(基础: 可选风格参数配置, 补丁: 可选风格参数配置): 可选风格参数配置 {
  return {
    ...基础,
    ...补丁,
    ...(基础.内容 !== undefined || 补丁.内容 !== undefined
      ? { 内容: { ...(基础.内容 ?? {}), ...(补丁.内容 ?? {}) } }
      : {}),
    ...(基础.话语 !== undefined || 补丁.话语 !== undefined
      ? { 话语: { ...(基础.话语 ?? {}), ...(补丁.话语 ?? {}) } }
      : {}),
    ...(基础.礼貌 !== undefined || 补丁.礼貌 !== undefined
      ? { 礼貌: { ...(基础.礼貌 ?? {}), ...(补丁.礼貌 ?? {}) } }
      : {}),
    ...(基础.言语行为 !== undefined || 补丁.言语行为 !== undefined
      ? { 言语行为: { ...(基础.言语行为 ?? {}), ...(补丁.言语行为 ?? {}) } }
      : {}),
    ...(基础.评价 !== undefined || 补丁.评价 !== undefined
      ? { 评价: { ...(基础.评价 ?? {}), ...(补丁.评价 ?? {}) } }
      : {}),
    ...(基础.裁剪 !== undefined || 补丁.裁剪 !== undefined
      ? { 裁剪: { ...(基础.裁剪 ?? {}), ...(补丁.裁剪 ?? {}) } }
      : {}),
    ...(基础.词汇 !== undefined || 补丁.词汇 !== undefined
      ? { 词汇: { ...(基础.词汇 ?? {}), ...(补丁.词汇 ?? {}) } }
      : {}),
    ...(基础.韵律 !== undefined || 补丁.韵律 !== undefined
      ? { 韵律: { ...(基础.韵律 ?? {}), ...(补丁.韵律 ?? {}) } }
      : {}),
  }
}
