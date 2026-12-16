import { z } from 'zod'

export let 默认角色生成提示词 = [
  '你是一名擅长将形式化语言学与语用学参数转译为生动人物画像的文风设计师。',
  '请根据给定的风格参数配置，构思一个鲜活、有记忆点的说话人角色名与简介描述。',
].join('\n')

export let AI模型配置Schema = z
  .object({
    baseUrl: z.string().trim().min(1),
    apiKey: z.string().trim().min(1),
    modelName: z.string().trim().min(1),
    supportsToolCall: z.boolean(),
  })
  .strict()
export type AI模型配置 = z.infer<typeof AI模型配置Schema>

export let 可选风格参数V3Schema = z
  .object({
    角色名称: z.string().trim().min(1).optional(),
    听话人称呼: z.string().trim().min(1).optional(),
    心理与姿态描述: z.string().trim().min(1).optional(),
    权力差: z.number().optional(),
    社交距离: z.number().optional(),
    内容: z
      .object({
        事件颗粒度: z.enum(['宏观概括', '均衡叙事', '微观细致']).optional(),
        允许现场闲笔: z.boolean().optional(),
      })
      .strict()
      .optional(),
    话语: z
      .object({
        叙事推进偏好: z.enum(['线性顺叙', '允许插叙回望', '多视角交织']).optional(),
        段落合并倾向: z.enum(['紧凑大段', '自然均衡', '短段明快']).optional(),
      })
      .strict()
      .optional(),
    礼貌: z
      .object({ 缓冲倾向: z.enum(['直白率真', '适度顾全', '委婉克制']).optional() })
      .strict()
      .optional(),
    言语行为: z
      .object({
        语力偏好: z.enum(['陈述为主', '夹叙夹议反问', '情绪外放感叹']).optional(),
        情绪波动幅度: z.enum(['克制平稳', '适中起伏', '强烈鲜明']).optional(),
      })
      .strict()
      .optional(),
    评价: z
      .object({
        默认介入倾向: z.enum(['独白断言', '留白试探', '自我改口', '混合切换']).optional(),
        修饰克制度: z.enum(['极简白描', '动词内化为主', '允许感官修饰']).optional(),
        评价密度: z.enum(['低', '中', '高']).optional(),
      })
      .strict()
      .optional(),
    裁剪: z
      .object({
        省略倾向: z.enum(['尽量保留完整', '适度承前省略', '高度凝练留白']).optional(),
        句法合并倾向: z.enum(['独立成句', '适度合并', '紧凑复合']).optional(),
      })
      .strict()
      .optional(),
    词汇: z
      .object({
        语域倾向: z.enum(['口语日常', '平实白话', '书面雅致', '专业冷静']).optional(),
        虚词密度倾向: z.enum(['极低', '偏低', '适中', '偏高']).optional(),
      })
      .strict()
      .optional(),
    韵律: z
      .object({
        句长倾向: z.enum(['极短碎句', '短句为主', '长短交错', '绵密长句']).optional(),
        停顿节奏倾向: z.enum(['高频逗号急促', '短促句号利落', '反问感叹多', '波澜不惊']).optional(),
        典型句长区间: z.tuple([z.number().int().positive(), z.number().int().positive()]).optional(),
        偏好结尾标点: z.enum(['。', '.', '？', '！', '……', '']).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
export type 可选风格参数V3 = z.infer<typeof 可选风格参数V3Schema>

export let 文风角色摘要Schema = z
  .object({
    id: z.string(),
    name: z.string().min(1),
    description: z.string(),
    styleParams: 可选风格参数V3Schema,
    updatedAt: z.string(),
  })
  .strict()
export type 文风角色摘要 = z.infer<typeof 文风角色摘要Schema>
