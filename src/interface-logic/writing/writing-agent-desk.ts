import type { 作答请求 } from '../../model/writing/index'
import type { 写作结束 } from '../../model/writing/task/writing-task-contract'

export type 待答步骤 = { 步骤id: string; 阶段: string; 轮次: number; 提示: string }
export type 作答台动向 = { 类型: '提问'; 步骤: 待答步骤 } | { 类型: '结束'; 结束: 写作结束 }

export class 任务主动停止错误 extends Error {
  public constructor() {
    super('任务已暂停')
  }
}

type 待答项 = { 步骤: 待答步骤; 交卷: (回答: string) => void; 停止: () => void }

// 智能体可能正在等用户回答问题，留足一天
let 最长无人作答毫秒 = 24 * 60 * 60_000

/**
 * 写作流程与外部智能体之间的交接处：写作流程把每一步的提问放上来，智能体取走并交回回答。
 * 同一时刻最多有一个待答步骤；智能体太久不作答时，写作任务以失败告终。
 */
export class 智能体作答台 {
  private 待答: 待答项 | null = null
  private 结束结果: 写作结束 | null = null
  private 已停止 = false
  private 已提问数: number
  private 等待者 = new Set<(动向: 作答台动向) => void>()

  /** 接着之前的任务作答时，步骤编号从已答过的步数往后排。 */
  public constructor(已答步数 = 0) {
    this.已提问数 = 已答步数
  }

  public 作答(请求: 作答请求): Promise<string> {
    if (this.已停止) return Promise.reject(new 任务主动停止错误())
    if (this.待答 !== null) throw new Error('上一步尚未作答，不能提出新的问题')
    this.已提问数++
    let 步骤: 待答步骤 = { 步骤id: String(this.已提问数), 阶段: 请求.阶段, 轮次: 请求.轮次, 提示: 请求.内容 }
    return new Promise((完成, 失败): void => {
      let 计时器 = globalThis.setTimeout((): void => {
        this.待答 = null
        失败(new Error('智能体太久没有提交下一步，任务已停止'))
      }, 最长无人作答毫秒)
      this.待答 = {
        步骤,
        交卷: (回答): void => {
          globalThis.clearTimeout(计时器)
          this.待答 = null
          完成(回答)
        },
        停止: (): void => {
          globalThis.clearTimeout(计时器)
          this.待答 = null
          失败(new 任务主动停止错误())
        },
      }
      this.通知({ 类型: '提问', 步骤 })
    })
  }

  /** 主动暂停当前等待中的任务。 */
  public 停止(): void {
    if (this.结束结果 !== null || this.已停止) return
    this.已停止 = true
    if (this.待答 !== null) this.待答.停止()
  }

  /** 提交待答步骤的回答；步骤已经答过时不做任何事，便于智能体在没收到回应时重新提交。 */
  public 交卷(步骤id: string, 回答: string): void {
    if (this.待答 === null || this.待答.步骤.步骤id !== 步骤id) return
    this.待答.交卷(回答)
  }

  public 宣布结束(结束: 写作结束): void {
    this.结束结果 = 结束
    this.通知({ 类型: '结束', 结束 })
  }

  /** 返回当前的待答步骤或最终结果；两者都还没有时等到其中之一出现。 */
  public 取得动向(): Promise<作答台动向> {
    if (this.结束结果 !== null) return Promise.resolve({ 类型: '结束', 结束: this.结束结果 })
    if (this.待答 !== null) return Promise.resolve({ 类型: '提问', 步骤: this.待答.步骤 })
    return new Promise((完成): void => void this.等待者.add(完成))
  }

  private 通知(动向: 作答台动向): void {
    let 全部 = [...this.等待者]
    this.等待者.clear()
    for (let 完成 of 全部) 完成(动向)
  }
}
