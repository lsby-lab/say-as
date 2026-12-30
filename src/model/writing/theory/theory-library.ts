import { z } from 'zod'
import type { 维度理论项, 维度资料 } from '../dimension/dimension'
import { 全部维度 } from '../dimensions/index'
import type { 理论资料 } from './theory'

/** 一次写作里，谁切入点，各维度归哪份理论管。 */
export let 理论搭配Schema = z
  .object({
    切入点: z.string(),
    结构与衔接: z.string(),
    语气与用词: z.string(),
    内容与细节: z.string(),
    对话与视角: z.string(),
  })
  .strict()
export type 理论搭配 = z.infer<typeof 理论搭配Schema>
export type 岗位 = keyof 理论搭配
export let 做法方面列表 = ['结构与衔接', '语气与用词', '内容与细节', '对话与视角'] as const
export type 做法方面 = (typeof 做法方面列表)[number]
export let 岗位列表 = ['切入点', ...做法方面列表] as const satisfies readonly 岗位[]

/** 用户点名要用的理论；没点名的维度由抽签决定。 */
export type 指定搭配 = Readonly<Partial<Record<岗位, string | undefined>>>

/** 从 0 到数量减一之间随机取一个整数。 */
export type 抽签 = (数量: number) => number

export function 抽一个<项>(候选: readonly 项[], 抽: 抽签): { 序号: number; 值: 项 } {
  let 序号 = 抽(候选.length)
  let 值 = 候选[序号]
  if (值 === undefined)
    throw new Error(`抽签给出了范围外的结果：共 ${String(候选.length)} 个，抽到第 ${String(序号)} 个`)
  return { 序号, 值 }
}

/**
 * 理论库以维度为索引，管理每个维度容纳哪些理论及其提示词。
 * 可以为一次写作配齐理论，再取出切入点提示与各维度的做法。
 */
export class 理论库 {
  private readonly 维度表: ReadonlyMap<string, 维度资料>
  private readonly 理论表: ReadonlyMap<string, 理论资料>

  public constructor(维度们: readonly 维度资料[] = 全部维度) {
    this.维度表 = new Map(维度们.map((维度) => [维度.名称, 维度]))
    let 理论收集 = new Map<string, 理论资料>()
    for (let 维度 of 维度们) {
      for (let 项 of 维度.理论列表) {
        理论收集.set(项.理论.名称, 项.理论)
      }
    }
    this.理论表 = 理论收集
  }

  public 列出可选(岗: 岗位): string[] {
    let 维度 = this.维度表.get(岗)
    if (维度 === undefined) throw new Error(`未知维度：${岗}`)
    return 维度.理论列表.map((项) => 项.理论.名称)
  }

  /** 点名的照点名来；切入点理论也管某个维度时优先归它；其余随机抽签。 */
  public 选用(指定: 指定搭配, 抽: 抽签): 理论搭配 {
    for (let 岗 of 岗位列表) {
      let 名称 = 指定[岗]
      if (名称 !== undefined && this.列出可选(岗).includes(名称) === false) {
        throw new Error(`“${名称}”不能用在“${岗}”上，可选：${this.列出可选(岗).join('、')}`)
      }
    }
    let 抽岗位 = (岗: 岗位): string => 抽一个(this.列出可选(岗), 抽).值
    let 切入点 = 指定.切入点 ?? 抽岗位('切入点')
    let 选 = (方面: 做法方面): string => 指定[方面] ?? (this.列出可选(方面).includes(切入点) ? 切入点 : 抽岗位(方面))
    return {
      切入点,
      结构与衔接: 选('结构与衔接'),
      语气与用词: 选('语气与用词'),
      内容与细节: 选('内容与细节'),
      对话与视角: 选('对话与视角'),
    }
  }

  public 取出处(名称: string): string {
    return this.理论表.get(名称)?.出处 ?? 名称
  }

  public 取解释(名称: string): string {
    return this.理论表.get(名称)?.解释 ?? ''
  }

  public 取切入点提示(名称: string): string {
    let 项 = this.取维度理论项('切入点', 名称)
    return 项.提示词.join('\n')
  }

  /** 把各维度的理论出处与提示词排成一段，供「定安排」使用。 */
  public 写做法(搭配: 理论搭配, 方面们: readonly 做法方面[] = 做法方面列表): string {
    let 段落 = 方面们.map((方面) => {
      let 项 = this.取维度理论项(方面, 搭配[方面])
      return `${方面}（参考 ${项.理论.出处}）：\n${项.提示词.map((条) => `- ${条}`).join('\n')}`
    })
    return `照这几条来做：\n\n${段落.join('\n\n')}`
  }

  private 取维度理论项(岗: 岗位, 理论名称: string): 维度理论项 {
    let 维度 = this.维度表.get(岗)
    if (维度 === undefined) throw new Error(`未知维度：${岗}`)
    let 项 = 维度.理论列表.find((条目) => 条目.理论.名称 === 理论名称)
    if (项 === undefined) throw new Error(`“${理论名称}”没有配置在“${岗}”维度下`)
    return 项
  }
}
