import { 从文本提取结果 } from '@lsby/ai-call'
import type { z } from 'zod'
import { 未通过检查说明 } from '../task/message-note'

export type 作答请求 = Readonly<{
  阶段: string
  /** 同一个问题的第几次作答；大于 1 表示上次的回答没有通过检查。 */
  轮次: number
  内容: string
  格式: 'JSON' | '文字'
}>

/** 把每次提问交给它作答，返回回答原文；可以是模型接口，也可以是外部智能体。 */
export type 作答方 = (请求: 作答请求) => Promise<string>

export type 对话消息 = Readonly<{ 阶段: string; 角色: '提问' | '回答'; 说明: string; 内容: string; 时间: string }>

export type 提问内容 = Readonly<{ 阶段: string; 提示: string; 说明?: string }>

let 每步最多作答 = 4

function 取出JSON(原文: string): unknown {
  let 开始 = 原文.indexOf('{')
  let 结束 = 原文.lastIndexOf('}')
  if (开始 < 0 || 结束 < 开始) throw new Error('回答中没有找到 JSON 对象')
  return JSON.parse(原文.slice(开始, 结束 + 1))
}

/**
 * 提问器代写作流程向作答方提问。
 * 回答不合格时会说明原因并要求重答，超过次数则报错；往来的每条消息都会通知出去。
 */
export class 提问器 {
  private readonly 作答方: 作答方
  private readonly 新增消息: (消息: 对话消息) => void

  public constructor(作答方: 作答方, 新增消息: (消息: 对话消息) => void) {
    this.作答方 = 作答方
    this.新增消息 = 新增消息
  }

  public 问JSON<输出>(
    问题: 提问内容,
    schema: z.ZodType<输出>,
    检查: (结果: 输出) => readonly string[] = (): string[] => [],
  ): Promise<输出> {
    return this.提问(问题, 'JSON', (原文) => {
      let 提取 = 从文本提取结果(原文, schema)
      let 结果 = 提取 !== null ? schema.parse(提取) : schema.parse(取出JSON(原文))
      let 毛病 = 检查(结果)
      if (毛病.length > 0) throw new Error(毛病.join('\n'))
      return 结果
    })
  }

  /** 读取函数从回答原文里取出要的东西，取不出来时抛错说明原因。 */
  public 问文字<输出>(问题: 提问内容, 读取: (原文: string) => 输出): Promise<输出> {
    return this.提问(问题, '文字', 读取)
  }

  private async 提问<输出>(问题: 提问内容, 格式: 作答请求['格式'], 读取: (原文: string) => 输出): Promise<输出> {
    let { 阶段 } = 问题
    let 内容 = 问题.提示
    let 原因 = ''
    for (let 轮次 = 1; 轮次 <= 每步最多作答; 轮次++) {
      this.记录(阶段, '提问', 轮次 === 1 ? (问题.说明 ?? '') : 未通过检查说明, 内容)
      let 原文 = await this.作答方({ 阶段, 轮次, 内容, 格式 })
      this.记录(阶段, '回答', 轮次 === 1 ? '' : `第 ${String(轮次)} 次作答`, 原文)
      try {
        return 读取(原文)
      } catch (错误) {
        原因 = 错误 instanceof Error ? 错误.message : String(错误)
        内容 = `没有通过检查：\n${原因}\n请重新给出完整的回答。`
      }
    }
    throw new Error(`「${阶段}」连续 ${String(每步最多作答)} 次作答都没有通过检查：${原因}`)
  }

  private 记录(阶段: string, 角色: 对话消息['角色'], 说明: string, 内容: string): void {
    this.新增消息({ 阶段, 角色, 说明, 内容, 时间: new Date().toISOString() })
  }
}
