import { z } from 'zod'
import { 展开评价标签说明 } from '../auto-evolution/evaluation-tags'
import { type 写作任务类型, type 稿件版本 } from '../task/writing-task-contract'
import { 全部理论 } from '../theories/index'
import { 提问器, type 作答方, type 对话消息 } from './questioner'
import { 演化数组项Schema, type 写作演化记录, type 演化数组项 } from './writing-evolve-record'
import type { 步骤进度 } from './writing-runner'

export type 写作演化进度 = Readonly<{
  步骤列表: readonly 步骤进度[]
  记录: 写作演化记录
  正文: string | null
  待评审稿: 稿件版本 | null
  新消息: 对话消息 | null
}>

export type 写作演化参数 = Readonly<{
  需求: string
  任务类型: 写作任务类型
  原正文: string | null
  正向标签: readonly string[]
  反向标签: readonly string[]
  目标分数: number
  最大步数: number
  恢复: Readonly<{ 记录: 写作演化记录; 正文: string | null }> | null
  进度回调: (进度: 写作演化进度) => void
}>

export type 写作演化结果 = Readonly<{ text: string; 记录: 写作演化记录 }>

let 初始命题输出Schema = z
  .object({ 命题列表: z.array(z.string().trim().min(1)).min(1).describe('按写作逻辑拆分的初始命题字符串数组') })
  .strict()

let 评审输出Schema = z
  .object({
    score: z.number().int().min(0).max(100).describe('综合评分，0到100之间的整数'),
    feedback: z.string().trim().min(1).describe('具体扣分点、亮点及可执行修改意见'),
  })
  .strict()

let 操作输出Schema = z
  .object({
    mode: z.enum(['瘦身分段', '风格转译']).describe('本次选择的演化动作'),
    theoryHint: z.string().trim().min(1).describe('从理论库挑选1到3个理论名称，多个用 / 分隔'),
    instruction: z.string().describe('本次针对性操作说明（可为空字符串）'),
    结果数组: z.array(演化数组项Schema).min(1).describe('演化后的完整文章数组'),
  })
  .strict()

function 转换Schema文本(模式: z.ZodTypeAny): string {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return JSON.stringify(副本)
}

export function 拍平演化数组为段落列表(数组: readonly 演化数组项[]): string[] {
  let 拍平项 = (项: 演化数组项): string => (typeof 项 === 'string' ? 项 : 项.map((子) => 拍平项(子)).join(''))
  return 数组.map((项) => 拍平项(项))
}

export function 拍平演化数组为正文(数组: readonly 演化数组项[]): string {
  return 拍平演化数组为段落列表(数组).join('\n\n')
}

function 拆分原文为初始命题(原正文: string): string[] {
  let 列表 = 原正文
    .split(/\r?\n/u)
    .map((行) => 行.trim())
    .filter((行) => 行 !== '')
  if (列表.length === 0) throw new Error('原正文按行拆解后为空')
  return 列表
}

function 构建初始命题提问(需求: string): string {
  return [
    '请根据以下用户需求，先拆解并生成一份用于后续理论演化的「初始命题数组」（每条是一个完整、平实的事实或观点短句，不要提前润色或套用模板）。',
    `用户需求：${需求}`,
    `请严格输出单个合法 JSON 对象：\n${转换Schema文本(初始命题输出Schema)}`,
  ].join('\n\n')
}

function 构建评审提问(选项: {
  需求: string
  目标分数: number
  正向标签: readonly string[]
  反向标签: readonly string[]
  当前数据: readonly 演化数组项[]
  轮次说明: string
  附带标准: boolean
}): string {
  let 段落列表 = 拍平演化数组为段落列表(选项.当前数据)
  let 编号正文 = 段落列表.map((段, 索引) => `[第${String(索引 + 1)}段] ${段}`).join('\n\n')
  let 前导 = 选项.附带标准
    ? [
        '请先切换为【严格写作评审专家】视角（保持客观独立，不要因为前文是你自己改写的就放宽打分）。',
        `用户需求：${选项.需求}`,
        `通过分数线：${String(选项.目标分数)} / 100`,
        `【正向评分标准（满足越多越高分）】：\n${展开评价标签说明(选项.正向标签)}`,
        `【反向扣分标准（出现则大幅扣分并在修改意见中点名）】：\n${展开评价标签说明(选项.反向标签)}`,
      ]
    : ['请继续切换为【严格写作评审专家】视角，严格对照上述正向与反向评分标准打分并指出具体问题。']
  return [
    ...前导,
    `${选项.轮次说明}（共 ${String(段落列表.length)} 段）：\n${编号正文}`,
    `请严格按照以下 JSON Schema 输出单个合法 JSON 对象（不要附加解释）：\n${转换Schema文本(评审输出Schema)}`,
  ].join('\n\n')
}

function 构建操作提问(选项: {
  需求: string
  当前数据: readonly 演化数组项[]
  上轮分数: number
  目标分数: number
  修改意见: string
  附带理论库: boolean
  附带当前数据: boolean
}): string {
  let 理论清单 = 全部理论.map((t) => `- ${t.名称}（${t.出处}）：${t.解释}`).join('\n')
  let 前导 = 选项.附带理论库
    ? [
        '请切换为【写作演化操作者】视角。根据用户需求、评审修改意见与下方理论库，挑选最对症的理论执行全篇演化。',
        `用户需求：${选项.需求}`,
        `【可选理论库】：\n${理论清单}`,
        [
          '执行规则：',
          '1. 针对每轮评审修改意见，从理论库挑选 1~3 个最对症的理论，并选择动作「瘦身分段」（合并碎段、重构骨架）或「风格转译」（调整表达、引入、衔接与语域）；',
          '2. 对当前数据进行全篇演化，输出完整的 `结果数组`（保留核心事实，不要丢失重要内容）。',
        ].join('\n'),
      ]
    : ['请继续以【写作演化操作者】视角，针对下方评审意见挑选 1~3 个理论并完成本轮全篇演化。']
  return [
    ...前导,
    `当前评审得分：${String(选项.上轮分数)} / ${String(选项.目标分数)}（未达标）`,
    `评审修改意见：\n${选项.修改意见}`,
    ...(选项.附带当前数据
      ? [`当前数据（完整 JSON 数组）：\n${JSON.stringify(选项.当前数据, null, 2)}`]
      : ['请直接基于上一轮演化后的最新数组继续演化。']),
    `请严格按照以下 JSON Schema 输出单个合法 JSON 对象（不要附加解释）：\n${转换Schema文本(操作输出Schema)}`,
  ].join('\n\n')
}

function 构造已有步骤列表(记录: 写作演化记录): 步骤进度[] {
  let 列表: 步骤进度[] = []
  if (记录.initialItems !== null) {
    列表.push({
      名称: '生成初始命题',
      用途: 记录.taskType === '新写' ? '生成初始命题数组' : '按行拆解原稿为初始命题',
      参数: { 命题数: 记录.initialItems.length },
      状态: '完成',
      耗时毫秒: null,
    })
  }
  if (记录.initialScore !== null) {
    列表.push({
      名称: '初始评估',
      用途: '按正反向标签评估初始命题',
      参数: { 得分: 记录.initialScore, 目标分: 记录.targetScore },
      状态: '完成',
      耗时毫秒: null,
    })
  }
  for (let 步 of 记录.steps) {
    列表.push(
      {
        名称: `第${String(步.step)}轮演化`,
        用途: `${步.mode} · ${步.theoryHint}`,
        参数: { 动作: 步.mode, 理论: 步.theoryHint },
        状态: '完成',
        耗时毫秒: null,
      },
      {
        名称: `第${String(步.step)}轮评审`,
        用途: '严格对照正反向标签复评',
        参数: { 得分: 步.score, 结论: 步.action },
        状态: '完成',
        耗时毫秒: null,
      },
    )
  }
  return 列表
}

/** 面向外部智能体的写作演化运行器：每一步通过作答方交由智能体作答，并支持断点恢复。 */
export class 写作演化运行器 {
  private readonly 作答方: 作答方

  public constructor(选项: Readonly<{ 作答方: 作答方 }>) {
    this.作答方 = 选项.作答方
  }

  public async 运行(参数: 写作演化参数): Promise<写作演化结果> {
    if (参数.需求.trim() === '') throw new Error('写作需求不能为空')
    if (参数.任务类型 !== '新写' && (参数.原正文 === null || 参数.原正文.trim() === '')) {
      throw new Error(`${参数.任务类型}模式必须提供待处理正文`)
    }
    let 记录: 写作演化记录 = 参数.恢复?.记录 ?? {
      taskType: 参数.任务类型,
      positiveTags: [...参数.正向标签],
      negativeTags: [...参数.反向标签],
      targetScore: 参数.目标分数,
      maxSteps: 参数.最大步数,
      initialItems: null,
      initialScore: null,
      initialFeedback: null,
      currentItems: null,
      currentScore: null,
      currentFeedback: null,
      bestItems: null,
      bestScore: null,
      needAttachCurrent: true,
      steps: [],
    }
    let 步骤列表: 步骤进度[] = 构造已有步骤列表(记录)
    let 最新正文: string | null =
      参数.恢复?.正文 ?? (记录.bestItems !== null ? 拍平演化数组为正文(记录.bestItems) : null)
    let 待评审稿: 稿件版本 | null = null

    let 通知 = (新消息: 对话消息 | null): void => {
      参数.进度回调({ 步骤列表: [...步骤列表], 记录, 正文: 最新正文, 待评审稿, 新消息 })
    }
    let 问 = new 提问器(this.作答方, (消息) => 通知(消息))

    let 更新或新增步骤 = (步: 步骤进度): void => {
      let 位置 = 步骤列表.findIndex((项) => 项.名称 === 步.名称)
      if (位置 >= 0) 步骤列表[位置] = 步
      else 步骤列表.push(步)
    }

    if (记录.initialItems === null) {
      let 初始数组: string[]
      if (记录.taskType === '新写' || 参数.原正文 === null) {
        更新或新增步骤({ 名称: '生成初始命题', 用途: '生成初始命题数组', 参数: {}, 状态: '运行中', 耗时毫秒: null })
        通知(null)
        let 开始 = Date.now()
        let 回答 = await 问.问JSON({ 阶段: '生成初始命题', 提示: 构建初始命题提问(参数.需求) }, 初始命题输出Schema)
        初始数组 = 回答.命题列表
        更新或新增步骤({
          名称: '生成初始命题',
          用途: '生成初始命题数组',
          参数: { 命题数: 初始数组.length },
          状态: '完成',
          耗时毫秒: Date.now() - 开始,
        })
      } else {
        初始数组 = 拆分原文为初始命题(参数.原正文)
        更新或新增步骤({
          名称: '生成初始命题',
          用途: '按行拆解原稿为初始命题',
          参数: { 命题数: 初始数组.length },
          状态: '完成',
          耗时毫秒: 0,
        })
      }
      记录 = { ...记录, initialItems: 初始数组, currentItems: 初始数组, bestItems: 初始数组, needAttachCurrent: true }
      最新正文 = 拍平演化数组为正文(初始数组)
      通知(null)
    }

    if (记录.initialScore === null && 记录.initialItems !== null) {
      更新或新增步骤({ 名称: '初始评估', 用途: '按正反向标签评估初始命题', 参数: {}, 状态: '运行中', 耗时毫秒: null })
      通知(null)
      let 开始 = Date.now()
      let 评审 = await 问.问JSON(
        {
          阶段: '初始评估',
          提示: 构建评审提问({
            需求: 参数.需求,
            目标分数: 记录.targetScore,
            正向标签: 记录.positiveTags,
            反向标签: 记录.negativeTags,
            当前数据: 记录.initialItems,
            轮次说明: '初始文章',
            附带标准: true,
          }),
        },
        评审输出Schema,
      )
      记录 = {
        ...记录,
        initialScore: 评审.score,
        initialFeedback: 评审.feedback,
        currentScore: 评审.score,
        currentFeedback: 评审.feedback,
        bestScore: 评审.score,
      }
      更新或新增步骤({
        名称: '初始评估',
        用途: '按正反向标签评估初始命题',
        参数: { 得分: 评审.score, 目标分: 记录.targetScore },
        状态: '完成',
        耗时毫秒: Date.now() - 开始,
      })
      通知(null)
    }

    if ((记录.initialScore ?? 0) >= 记录.targetScore && 记录.bestItems !== null) {
      let 最终正文 = 拍平演化数组为正文(记录.bestItems)
      最新正文 = 最终正文
      通知(null)
      return { text: 最终正文, 记录 }
    }

    for (let step = 记录.steps.length + 1; step <= 记录.maxSteps; step++) {
      let 当前数组 = 记录.currentItems ?? 记录.initialItems
      let 当前分数 = 记录.currentScore ?? 记录.initialScore ?? 0
      let 当前意见 = 记录.currentFeedback ?? 记录.initialFeedback ?? ''
      if (当前数组 === null) throw new Error('演化状态异常：缺少当前命题数组')

      let 演化节点名 = `第${String(step)}轮演化`
      更新或新增步骤({ 名称: 演化节点名, 用途: '挑选理论并演化', 参数: {}, 状态: '运行中', 耗时毫秒: null })
      通知(null)
      let 演化开始 = Date.now()
      let 操作 = await 问.问JSON(
        {
          阶段: 演化节点名,
          提示: 构建操作提问({
            需求: 参数.需求,
            当前数据: 当前数组,
            上轮分数: 当前分数,
            目标分数: 记录.targetScore,
            修改意见: 当前意见,
            附带理论库: step === 1 || 参数.恢复 !== null,
            附带当前数据: 记录.needAttachCurrent,
          }),
        },
        操作输出Schema,
      )
      待评审稿 = {
        round: step,
        text: 拍平演化数组为正文(操作.结果数组),
        operation: { mode: 操作.mode, theory: 操作.theoryHint, instruction: 操作.instruction },
        review: null,
        decision: null,
      }
      更新或新增步骤({
        名称: 演化节点名,
        用途: `${操作.mode} · ${操作.theoryHint}`,
        参数: { 动作: 操作.mode, 理论: 操作.theoryHint },
        状态: '完成',
        耗时毫秒: Date.now() - 演化开始,
      })
      通知(null)

      let 评审节点名 = `第${String(step)}轮评审`
      更新或新增步骤({ 名称: 评审节点名, 用途: '严格对照正反向标签复评', 参数: {}, 状态: '运行中', 耗时毫秒: null })
      通知(null)
      let 评审开始 = Date.now()
      let 复评 = await 问.问JSON(
        {
          阶段: 评审节点名,
          提示: 构建评审提问({
            需求: 参数.需求,
            目标分数: 记录.targetScore,
            正向标签: 记录.positiveTags,
            反向标签: 记录.negativeTags,
            当前数据: 操作.结果数组,
            轮次说明: `第 ${String(step)} 步演化后文章`,
            附带标准: false,
          }),
        },
        评审输出Schema,
      )
      let 通过 = 复评.score >= 记录.targetScore
      let 动作: '前进' | '回退' | '达标结束' = 通过 ? '达标结束' : 复评.score > 当前分数 ? '前进' : '回退'
      let 最优分数 = 记录.bestScore ?? 0
      let 新最优数组 = 复评.score > 最优分数 ? 操作.结果数组 : (记录.bestItems ?? 操作.结果数组)
      let 新最优分数 = 复评.score > 最优分数 ? 复评.score : 最优分数

      更新或新增步骤({
        名称: 评审节点名,
        用途: '严格对照正反向标签复评',
        参数: { 得分: 复评.score, 结论: 动作 },
        状态: '完成',
        耗时毫秒: Date.now() - 评审开始,
      })

      记录 = {
        ...记录,
        bestItems: 新最优数组,
        bestScore: 新最优分数,
        ...(动作 === '前进' || 动作 === '达标结束'
          ? {
              currentItems: 操作.结果数组,
              currentScore: 复评.score,
              currentFeedback: 复评.feedback,
              needAttachCurrent: false,
            }
          : {
              currentFeedback: `上一次尝试（${操作.mode} · ${操作.theoryHint}）只得 ${String(复评.score)} 分（未超过当前 ${String(当前分数)} 分），已回退到上一版。失败原因：${复评.feedback}\n请换用其他更对症的理论或调整写法重试。`,
              needAttachCurrent: true,
            }),
        steps: [
          ...记录.steps,
          {
            step,
            mode: 操作.mode,
            theoryHint: 操作.theoryHint,
            instruction: 操作.instruction,
            score: 复评.score,
            feedback: 复评.feedback,
            action: 动作,
            items: 操作.结果数组,
          },
        ],
      }
      最新正文 = 拍平演化数组为正文(新最优数组)
      待评审稿 = null
      通知(null)

      if (通过 === true) break
    }

    let 最终数组 = 记录.bestItems ?? 记录.currentItems ?? 记录.initialItems
    if (最终数组 === null) throw new Error('演化结束但未产出有效正文')
    let 最终正文 = 拍平演化数组为正文(最终数组)
    最新正文 = 最终正文
    通知(null)
    return { text: 最终正文, 记录 }
  }
}
