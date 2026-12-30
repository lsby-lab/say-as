import {
  写切入提问,
  写安排提问,
  写成稿提问,
  写改稿提问,
  写看效果提问,
  写讲法提问,
  取抽中的,
  描述要做成的样子,
  空白新写记录,
  type 查看依据,
} from './prompts'
import { 提问器, type 作答方, type 对话消息 } from './questioner'
import { 取出正文, 应用文章改动, 文章改动Schema, 查看结果Schema, 检查文章 } from './text-edit'
import { 全部理论 } from './theories/index'
import { 抽一个, 理论库, type 抽签, type 指定搭配 } from './theory/theory-library'
import { 切入回答Schema, type 写作记录, type 新写记录 } from './writing-record'

export type 步骤进度 = Readonly<{
  名称: string
  用途: string
  /** 供展示：用了哪份理论，抽中了什么。 */
  参数: Readonly<Record<string, unknown>>
  状态: '等待' | '运行中' | '完成' | '失败'
  耗时毫秒: number | null
}>

export type 写作进度 = Readonly<{
  步骤列表: readonly 步骤进度[]
  记录: 写作记录
  /** 已经写出的最新正文；还没写到时为 null。 */
  正文: string | null
  /** 本次通知带来的新消息；只是进度变化时为 null。 */
  新消息: 对话消息 | null
}>

export type 写作参数 = Readonly<{
  需求: string
  /** 在这篇稿件上修改；从零开始写时为 null。 */
  原正文: string | null
  指定: 指定搭配
  /** 接着之前停下的地方写。 */
  恢复: Readonly<{ 记录: 写作记录; 正文: string | null }> | null
  进度回调: (进度: 写作进度) => void
}>

export type 写作结果 = Readonly<{ text: string; 记录: 写作记录 }>

type 步骤名 = '定切入' | '想讲法' | '定安排' | '写正文' | '改稿' | '看效果'

let 用途表: Record<步骤名, string> = {
  定切入: '领头的理论问自己一个问题，答八个，抽一个定下最先写什么',
  想讲法: '照领头理论的步骤，想好整篇先讲什么后讲什么',
  定安排: '照各份理论的做法，把每一段的内容、语气和细节定下来',
  写正文: '照安排写出完整文章',
  改稿: '照用户的话修改现有稿件',
  看效果: '通读成稿查漏补缺，把毛病和套话改掉',
}

/**
 * 写作运行器是整套写作流程的入口。
 * 里面保存了作答方和抽签的办法。
 * 可以通过它照用户的话从零写出文章，或在现有稿件上修改；带上之前的记录就能接着停下的地方写。
 */
export class 写作运行器 {
  private readonly 作答方: 作答方
  private readonly 抽: 抽签
  private readonly 同会话: boolean
  private readonly 库 = new 理论库(全部理论)

  public constructor(选项: Readonly<{ 作答方: 作答方; 抽签: 抽签; 同会话?: boolean }>) {
    this.作答方 = 选项.作答方
    this.抽 = 选项.抽签
    this.同会话 = 选项.同会话 ?? false
  }

  public async 运行({ 需求, 原正文, 指定, 恢复, 进度回调 }: 写作参数): Promise<写作结果> {
    if (需求.trim() === '') throw new Error('写作需求不能为空')
    let 初始记录 =
      恢复?.记录 ??
      (原正文 === null
        ? 空白新写记录(this.库.选用(指定, this.抽))
        : ({ 种类: '修改', 已看过: false, 耗时: {} } as const))
    return await new 写作过程({
      需求,
      记录: 初始记录,
      正文: 恢复?.正文 ?? null,
      库: this.库,
      抽: this.抽,
      作答方: this.作答方,
      同会话: this.同会话,
      进度回调,
    }).做完(原正文)
  }
}

type 过程资料 = Readonly<{
  需求: string
  记录: 写作记录
  正文: string | null
  库: 理论库
  抽: 抽签
  作答方: 作答方
  同会话: boolean
  进度回调: (进度: 写作进度) => void
}>

/** 一次写作从开始到结束的过程：每做完一步就更新记录并通知出去。 */
class 写作过程 {
  private readonly 资料: 过程资料
  private readonly 问: 提问器
  private 记录: 写作记录
  private 正文: string | null
  private 当前: { 名称: 步骤名; 状态: '运行中' | '失败' } | null = null
  private 上文已有需求 = false
  private 上文已有正文 = false

  public constructor(资料: 过程资料) {
    this.资料 = 资料
    this.记录 = 资料.记录
    this.正文 = 资料.正文
    this.问 = new 提问器(资料.作答方, (消息): void => this.通知(消息))
  }

  public async 做完(原正文: string | null): Promise<写作结果> {
    this.通知(null)
    let 样子: string | null = null
    switch (this.记录.种类) {
      case '新写':
        样子 = await this.新写(this.记录)
        break
      case '修改':
        if (原正文 === null) throw new Error('没有找到要修改的稿件')
        if (this.正文 === null) await this.做一步('改稿', async () => await this.改稿(原正文))
        break
    }
    if (this.记录.已看过 === false) await this.做一步('看效果', async () => await this.看效果(样子))
    if (this.正文 === null) throw new Error('步骤都已做完，但没有写出正文')
    return { text: this.正文, 记录: this.记录 }
  }

  /** 做到正文写好为止，返回这篇文章要做成的样子。 */
  private async 新写(记录: 新写记录): Promise<string> {
    let { 需求, 库, 抽 } = this.资料
    let { 搭配 } = 记录
    let 领头 = 库.取领头(搭配.领头)

    let 切入 =
      记录.切入 ??
      (await this.做一步('定切入', async () => {
        this.要附带需求()
        let 回答 = await this.问.问JSON({ 阶段: '定切入', 提示: 写切入提问(需求, 领头) }, 切入回答Schema)
        let 结果 = { ...回答, 抽到: 抽一个(回答.答们, 抽).序号 }
        this.记下({ 切入: 结果 })
        return 结果
      }))
    let 答案 = 取抽中的(切入)

    let 讲法 =
      记录.讲法 ??
      (await this.做一步('想讲法', async () => {
        let 附带需求 = this.要附带需求()
        let 结果 = await this.问.问文字({ 阶段: '想讲法', 提示: 写讲法提问(需求, 领头, 答案, 附带需求) }, 读出文字)
        this.记下({ 讲法: 结果 })
        return 结果
      }))

    let 样子 = 描述要做成的样子(库.写做法(搭配), 答案.开头一瞥, 讲法)
    let 安排在上文 = 记录.安排 === null
    let 安排 =
      记录.安排 ??
      (await this.做一步('定安排', async () => {
        let 附带需求 = this.要附带需求()
        let 结果 = await this.问.问文字({ 阶段: '定安排', 提示: 写安排提问(需求, 样子, 附带需求) }, 读出文字)
        this.记下({ 安排: 结果 })
        return 结果
      }))

    if (this.正文 === null) {
      let 提示 = 写成稿提问(安排在上文 ? null : { 需求, 样子, 安排, 附带需求: this.要附带需求() })
      await this.做一步('写正文', async () => {
        let 正文 = await this.问.问文字({ 阶段: '写正文', 提示, 新对话: 安排在上文 === false }, 取出正文)
        this.上文已有正文 = true
        this.保存正文(正文)
      })
    }
    return 样子
  }

  private async 改稿(原正文: string): Promise<void> {
    this.要附带需求()
    let 新正文 = 原正文
    await this.问.问JSON({ 阶段: '改稿', 提示: 写改稿提问(this.资料.需求, 原正文) }, 文章改动Schema, ({ 替换列表 }) => {
      新正文 = 应用文章改动(原正文, 替换列表)
      return 检查文章(新正文)
    })
    this.保存正文(新正文)
  }

  private async 看效果(样子: string | null): Promise<void> {
    let 依据: 查看依据 = { 需求: this.资料.需求, 样子 }
    let 原来 = this.取正文()
    let 改后 = 原来
    let 附带正文 = this.资料.同会话 === false || this.上文已有正文 === false
    let 结果 = await this.问.问JSON(
      { 阶段: '看效果', 提示: 写看效果提问(依据, 原来, 附带正文), 新对话: 附带正文 },
      查看结果Schema,
      ({ 问题列表, 替换列表 }) => {
        if (问题列表.length > 0 !== 替换列表.length > 0) {
          return ['“问题列表”和“替换列表”要对应：有毛病就改掉，没有毛病时两项都填 []']
        }
        改后 = 应用文章改动(原来, 替换列表)
        return 检查文章(改后)
      },
    )
    if (结果.替换列表.length > 0) this.保存正文(改后)
    this.记下({ 已看过: true })
  }

  private 要附带需求(): boolean {
    if (this.资料.同会话 === false) return true
    let 需要 = this.上文已有需求 === false
    this.上文已有需求 = true
    return 需要
  }

  private 取正文(): string {
    if (this.正文 === null) throw new Error('正文还没有写好')
    return this.正文
  }

  private async 做一步<结果>(名称: 步骤名, 做: () => Promise<结果>): Promise<结果> {
    let 开始 = Date.now()
    this.当前 = { 名称, 状态: '运行中' }
    this.通知(null)
    try {
      let 结果 = await 做()
      this.当前 = null
      let 耗时 = { ...this.记录.耗时, [名称]: (this.记录.耗时[名称] ?? 0) + (Date.now() - 开始) }
      this.记录 = { ...this.记录, 耗时 }
      this.通知(null)
      return 结果
    } catch (错误) {
      this.当前 = { 名称, 状态: '失败' }
      this.通知(null)
      throw 错误
    }
  }

  private 记下(变化: Partial<Omit<新写记录, '种类' | '搭配'>>): void {
    this.记录 = { ...this.记录, ...变化 }
  }

  private 保存正文(正文: string): void {
    this.正文 = 正文
    this.通知(null)
  }

  private 通知(新消息: 对话消息 | null): void {
    this.资料.进度回调({ 步骤列表: this.描述步骤(), 记录: this.记录, 正文: this.正文, 新消息 })
  }

  private 描述步骤(): 步骤进度[] {
    let { 记录, 正文 } = this
    let 步骤们: { 名称: 步骤名; 做完: boolean; 参数: Record<string, unknown> }[]
    switch (记录.种类) {
      case '新写': {
        let { 搭配, 切入, 讲法, 安排 } = 记录
        let { 领头, ...其余 } = 搭配
        步骤们 = [
          {
            名称: '定切入',
            做完: 切入 !== null,
            参数: { 理论: 领头, ...(切入 === null ? {} : { 抽中: 取抽中的(切入) }) },
          },
          { 名称: '想讲法', 做完: 讲法 !== null, 参数: { 理论: 领头 } },
          { 名称: '定安排', 做完: 安排 !== null, 参数: { 理论: 其余 } },
          { 名称: '写正文', 做完: 正文 !== null, 参数: {} },
        ]
        break
      }
      case '修改':
        步骤们 = [{ 名称: '改稿', 做完: 正文 !== null, 参数: {} }]
        break
    }
    步骤们.push({ 名称: '看效果', 做完: 记录.已看过, 参数: {} })
    return 步骤们.map(({ 名称, 做完, 参数 }) => ({
      名称,
      用途: 用途表[名称],
      参数,
      状态: this.当前?.名称 === 名称 ? this.当前.状态 : 做完 ? '完成' : '等待',
      耗时毫秒: 记录.耗时[名称] ?? null,
    }))
  }
}

function 读出文字(原文: string): string {
  let 文字 = 原文.trim()
  if (文字 === '') throw new Error('回答是空的')
  return 文字
}
