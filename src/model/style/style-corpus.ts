import { z } from 'zod'

export let 默认抽样数量 = 30
export let 最大抽样数量 = 60

export let 例句来源类型Schema = z.enum(['原始语料', 'AI扩写', '手动添加'])
export type 例句来源类型 = z.infer<typeof 例句来源类型Schema>

export let 示例池条目Schema = z
  .object({
    id: z.string(),
    roleId: z.string(),
    content: z.string().min(1),
    sourceType: 例句来源类型Schema,
    enabled: z.boolean(),
    createdAt: z.string(),
  })
  .strict()
export type 示例池条目 = z.infer<typeof 示例池条目Schema>

export let 文风角色摘要Schema = z
  .object({
    id: z.string(),
    name: z.string().min(1),
    description: z.string(),
    lensSummary: z.string(),
    totalCount: z.number().int().min(0),
    enabledCount: z.number().int().min(0),
    rawCount: z.number().int().min(0),
    aiCount: z.number().int().min(0),
    manualCount: z.number().int().min(0),
    updatedAt: z.string(),
  })
  .strict()
export type 文风角色摘要 = z.infer<typeof 文风角色摘要Schema>

export let AI模型配置Schema = z
  .object({
    baseUrl: z.string().trim().min(1),
    apiKey: z.string().trim().min(1),
    modelName: z.string().trim().min(1),
    supportsToolCall: z.boolean(),
  })
  .strict()
export type AI模型配置 = z.infer<typeof AI模型配置Schema>

/**
 * 将用户粘贴的参考文章或句子切分为适合进入示例池的片段。
 * 保留段落内的句式节奏与标点习惯，过短的连续句子会自动合并为 1~3 句的连贯片段。
 */
export function 切分文风素材(原文: string, 目标最小字数: number = 18, 目标最大字数: number = 140): string[] {
  let 规范化 = 原文.replaceAll('\r\n', '\n').replaceAll('\r', '\n').trim()
  if (规范化 === '') return []

  let 段落列表 = 规范化
    .split(/\n+/u)
    .map((项): string => 项.trim())
    .filter((项): boolean => 项.length > 0)

  let 去重集合 = new Set<string>()
  let 结果: string[] = []

  let 写入片段 = (片段: string): void => {
    let 清理后 = 片段.trim()
    if (清理后 === '' || 去重集合.has(清理后) === true) return
    去重集合.add(清理后)
    结果.push(清理后)
  }

  for (let 段落 of 段落列表) {
    if (段落.length <= 目标最大字数) {
      写入片段(段落)
      continue
    }

    let 句列表 = 段落
      .split(/(?<=[。！？!?…；;])\s*/u)
      .map((项): string => 项.trim())
      .filter((项): boolean => 项.length > 0)

    let 缓冲 = ''
    for (let 句 of 句列表) {
      if (缓冲 === '') {
        缓冲 = 句
        continue
      }
      if (缓冲.length < 目标最小字数 || 缓冲.length + 句.length + 1 <= 目标最大字数) {
        缓冲 = `${缓冲}${句}`
        if (缓冲.length >= 目标最小字数 && 缓冲.length >= 目标最大字数 * 0.6) {
          写入片段(缓冲)
          缓冲 = ''
        }
        continue
      }
      写入片段(缓冲)
      缓冲 = 句
    }
    if (缓冲 !== '') 写入片段(缓冲)
  }

  return 结果
}

function 洗牌<T>(列表: readonly T[]): T[] {
  let 副本 = [...列表]
  for (let 索引 = 副本.length - 1; 索引 > 0; 索引 -= 1) {
    let 随机索引 = Math.floor(Math.random() * (索引 + 1))
    let 当前项 = 副本[索引]
    let 交换项 = 副本[随机索引]
    if (当前项 !== undefined && 交换项 !== undefined) {
      副本[索引] = 交换项
      副本[随机索引] = 当前项
    }
  }
  return 副本
}

/**
 * 从示例池中抽取指定数量的可用片段：
 * 优先从真实语料（原始语料与手动添加）中随机抽取，不足时再从 AI 扩写语料中随机补齐。
 */
export function 抽取示例池片段(条目列表: readonly 示例池条目[], 抽取数量: number): 示例池条目[] {
  let 有效数量 = Math.max(1, Math.min(最大抽样数量, 抽取数量))
  let 已启用列表 = 条目列表.filter((项): boolean => 项.enabled === true)
  if (已启用列表.length === 0) return []

  let 真实列表 = 洗牌(已启用列表.filter((项): boolean => 项.sourceType === '原始语料' || 项.sourceType === '手动添加'))
  let 扩写列表 = 洗牌(已启用列表.filter((项): boolean => 项.sourceType === 'AI扩写'))

  return [...真实列表, ...扩写列表].slice(0, 有效数量)
}

export function 构建文风提示词(
  角色: { 名称: string; 描述: string; 透镜摘要: string },
  示例列表: readonly 示例池条目[],
): string {
  let 角色描述 = 角色.描述.trim()
  let 行列表: string[] = [
    `请严格模仿角色「${角色.名称}」的写作/说话风格来回应用户的请求。`,
    ...(角色描述 !== '' ? [`角色说明：${角色描述}`] : []),
    '',
    '风格执行要求：',
    '1. 重点模仿下面参考例句中的用词偏好、句式长短节奏、标点符号、口癖与情绪姿态。',
    '2. 严禁照搬参考例句里的具体事件、人物或话题，只学习其表达腔调并应用到用户当前要求的主题上。',
    '3. 除非参考例句本身带有此类写法，否则避免使用“首先、其次、总而言之、值得注意的是”等常见模板化过渡词。',
    '',
  ]

  if (示例列表.length < 10 && 角色.透镜摘要.trim() !== '') {
    行列表.push('补充风格观察（少样本辅助）：', 角色.透镜摘要.trim(), '')
  }

  行列表.push(`参考例句（共 ${示例列表.length} 条）：`)
  示例列表.forEach((条目, 索引): void => {
    行列表.push(`${索引 + 1}. ${条目.content}`)
  })

  return 行列表.join('\n')
}
