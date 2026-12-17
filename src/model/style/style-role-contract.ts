import { z } from 'zod'

export let 默认角色生成提示词 = [
  '你是一名擅长将语言学与语用学参数转译为现代说话人画像的文风设计师。',
  '你的核心任务：',
  '1. 若提供了原始随机参数，请先做一致性分析，微调其中互相矛盾或别扭的项（尽量保留原本的反差与趣味，不要洗成平庸模板）；若提供了灵感描述，则按灵感构思一套协调的风格参数。',
  '2. 起一个简短、好记、现代白话的风格标签名或说话人外号（2-6字，例如「冷面吐槽机」「急躁碎碎念」「热心邻居」），严禁使用古装戏或网文风格的人名（如「陆守望」「沈墨」）。',
  '3. 用大白话写一段人物说话风格简介（30-80字），直接说明这人什么脾气、平时怎么开口说话，严禁文学散文腔或空洞套话。',
].join('\n')

export let AI模型配置Schema = z
  .object({
    baseUrl: z.string().trim().min(1),
    apiKey: z.string().trim(),
    modelName: z.string().trim().min(1),
    supportsToolCall: z.boolean(),
  })
  .strict()
export type AI模型配置 = z.infer<typeof AI模型配置Schema>

export let 可选风格参数V3Schema = z
  .object({
    语域: z
      .object({
        权力差: z.number().optional(),
        社交距离: z.number().optional(),
        语式媒介: z.enum(['即时对话', '短评吐槽', '正式长文', '独白']).optional(),
      })
      .strict()
      .optional(),
    内容: z
      .object({
        事件颗粒度: z.enum(['宏观概括', '均衡叙事', '微观细致']).optional(),
        闲笔数量区间: z
          .tuple([z.number().int().min(0), z.number().int().positive()])
          .nullable()
          .optional(),
        转写去修辞: z.boolean().optional(),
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
      .object({
        缓冲倾向: z.enum(['直白率真', '适度顾全', '委婉克制']).optional(),
        面子威胁度权重: z.object({ 低: z.number(), 中: z.number(), 高: z.number() }).strict().optional(),
      })
      .strict()
      .optional(),
    行为: z
      .object({
        语力偏好: z.enum(['陈述为主', '夹叙夹议反问', '情绪外放感叹']).optional(),
        情绪波动幅度: z.enum(['克制平稳', '适中起伏', '强烈鲜明']).optional(),
        允许行为列表: z
          .array(z.enum(['断言', '质问', '祈使', '感叹', '反讽']))
          .min(1)
          .optional(),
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
    扩展: z
      .object({
        扩展强度: z.enum(['克制留白', '均衡展开', '细腻丰沛']).optional(),
        偏好扩展方向: z.enum(['心理推演为主', '现场感官为主', '逻辑因果为主', '均衡']).optional(),
        最大卫星数: z.number().int().min(0).max(5).optional(),
        允许卫星类型: z
          .array(z.enum(['详述细化', '心理推演', '背景补全', '现场环境', '让步考量']))
          .min(1)
          .optional(),
      })
      .strict()
      .optional(),
    结构: z
      .object({ 焦点约束倾向: z.enum(['严格预设许可', '适度对比凸显', '强对比修辞']).optional() })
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
        音步偏好: z.enum(['双音节偶步对称', '自然均衡音步', '参差口语音步', '随语域自动']).optional(),
        典型句长区间: z.tuple([z.number().int().positive(), z.number().int().positive()]).optional(),
        语气助词补偿: z.enum(['禁用', '按需偶用', '口语常用']).optional(),
      })
      .strict()
      .optional(),
    风格例句: z.array(z.string().trim().min(1)).optional(),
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

export let 角色例句Schema = z
  .object({ id: z.string(), roleId: z.string(), content: z.string().trim().min(1), createdAt: z.string() })
  .strict()
export type 角色例句 = z.infer<typeof 角色例句Schema>
