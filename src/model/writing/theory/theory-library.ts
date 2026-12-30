import { z } from 'zod'
import { 做法方面列表, type 做法方面, type 理论做法, type 理论资料, type 领头问法 } from './theory'

/** 一次写作里，谁领头，各方面归哪份理论管。 */
export let 理论搭配Schema = z
  .object({
    领头: z.string(),
    结构与衔接: z.string(),
    语气与用词: z.string(),
    内容与细节: z.string(),
    对话与视角: z.string(),
  })
  .strict()
export type 理论搭配 = z.infer<typeof 理论搭配Schema>
export type 岗位 = keyof 理论搭配
export let 岗位列表 = ['领头', ...做法方面列表] as const satisfies readonly 岗位[]

/** 用户点名要用的理论；没点名的岗位由抽签决定。 */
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
 * 理论库里是全部写作理论，以及每份理论能担任哪些岗位。
 * 可以通过它为一次写作配齐理论，再取出各份理论的问法和做法。
 */
export class 理论库 {
  private readonly 理论表: ReadonlyMap<string, 理论资料>

  public constructor(全部: readonly 理论资料[]) {
    this.理论表 = new Map(全部.map((理论) => [理论.名称, 理论]))
    if (this.理论表.size !== 全部.length) throw new Error('理论库中有重名的理论')
  }

  /** 能担任这个岗位的理论；只看可用作主线的，还是连其余的也算上。 */
  public 列出可选(岗: 岗位, 范围: '可用作主线' | '全部'): string[] {
    return [...this.理论表.values()]
      .filter((理论) => {
        let 资料 = this.查岗位(理论, 岗)
        return 资料 !== undefined && (范围 === '全部' || 资料.可用作主线)
      })
      .map((理论) => 理论.名称)
  }

  /** 点名的照点名来；领头的理论能管的方面归它管；其余的抽签。 */
  public 选用(指定: 指定搭配, 抽: 抽签): 理论搭配 {
    for (let 岗 of 岗位列表) {
      let 名称 = 指定[岗]
      if (名称 !== undefined && this.列出可选(岗, '全部').includes(名称) === false) {
        throw new Error(`“${名称}”不能用在“${岗}”上，可选：${this.列出可选(岗, '全部').join('、')}`)
      }
    }
    let 抽岗位 = (岗: 岗位): string => 抽一个(this.列出可选(岗, '可用作主线'), 抽).值
    let 领头 = 指定.领头 ?? 抽岗位('领头')
    let 选 = (方面: 做法方面): string =>
      指定[方面] ?? (this.列出可选(方面, '可用作主线').includes(领头) ? 领头 : 抽岗位(方面))
    return {
      领头,
      结构与衔接: 选('结构与衔接'),
      语气与用词: 选('语气与用词'),
      内容与细节: 选('内容与细节'),
      对话与视角: 选('对话与视角'),
    }
  }

  public 取领头(名称: string): 领头问法 {
    return this.必须有(this.理论表.get(名称)?.领头, 名称, '领头')
  }

  /** 把几个方面的做法排成一段提示；不带理论的名字，免得模型去套它的招牌样子。 */
  public 写做法(搭配: 理论搭配, 方面们: readonly 做法方面[] = 做法方面列表): string {
    let 段落 = 方面们.map((方面) => {
      let { 条目 } = this.必须有(this.理论表.get(搭配[方面])?.做法[方面], 搭配[方面], 方面)
      return `${方面}：\n${条目.map((条) => `- ${条}`).join('\n')}`
    })
    return `照这几条来做：\n\n${段落.join('\n\n')}`
  }

  private 查岗位(理论: 理论资料, 岗: 岗位): 领头问法 | 理论做法 | undefined {
    switch (岗) {
      case '领头':
        return 理论.领头
      case '结构与衔接':
      case '语气与用词':
      case '内容与细节':
      case '对话与视角':
        return 理论.做法[岗]
    }
  }

  private 必须有<值>(资料: 值 | undefined, 名称: string, 岗: 岗位): 值 {
    if (资料 === undefined) throw new Error(`“${名称}”没有“${岗}”的做法`)
    return 资料
  }
}
