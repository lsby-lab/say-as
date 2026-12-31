import { z } from 'zod'
import { 人格库 } from '../persona/persona-library'
import type { 流水线, 流水线节点, 节点上下文 } from '../pipeline/pipeline'
import { 按名称取流水线 } from '../pipelines/index'
import { 抽一个, 理论库, type 抽签, type 指定搭配 } from '../theory/theory-library'
import { 提问器, type 作答方, type 对话消息 } from './questioner'
import { 应用文章改动, 文章改动Schema, 检查文章 } from './text-edit'
import { 取抽签选中项, 取文本内容, type 写作记录, type 节点产物 } from './writing-record'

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
  /** 指定人格塑造的种子词；不传时随机抽签，传「不使用」时跳过人格塑造。 */
  种子词?: string
  /** 接着之前停下的地方写。 */
  恢复: Readonly<{ 记录: 写作记录; 正文: string | null }> | null
  进度回调: (进度: 写作进度) => void
}>

export type 写作结果 = Readonly<{ text: string; 记录: 写作记录 }>

/**
 * 写作运行器是整套流水线模型的通用执行入口。
 * 它不写死具体步骤，只按传入的流水线配置顺序在同一对话中执行每个节点，并维护产物、耗时与断点恢复记录。
 */
export class 写作运行器 {
  private readonly 作答方: 作答方
  private readonly 抽: 抽签
  private readonly 库 = new 理论库()
  private readonly 人格 = new 人格库()

  public constructor(选项: Readonly<{ 作答方: 作答方; 抽签: 抽签 }>) {
    this.作答方 = 选项.作答方
    this.抽 = 选项.抽签
  }

  public async 运行({ 需求, 原正文, 指定, 种子词, 恢复, 进度回调 }: 写作参数): Promise<写作结果> {
    if (需求.trim() === '') throw new Error('写作需求不能为空')
    let 流水线 = 按名称取流水线(恢复?.记录.流水线 ?? (原正文 === null ? '新写' : '修改'))
    let 初始记录: 写作记录 = 恢复?.记录 ?? {
      流水线: 流水线.名称,
      搭配: 流水线.需要维度 ? this.库.选用(指定, this.抽) : null,
      种子词: 流水线.需要维度 ? this.人格.选用种子词(种子词, this.抽) : null,
      产物表: {},
      耗时: {},
    }
    return await new 流水线执行器({
      需求,
      流水线,
      记录: 初始记录,
      原正文,
      正文: 恢复?.正文 ?? null,
      库: this.库,
      抽: this.抽,
      作答方: this.作答方,
      进度回调,
    }).执行()
  }
}

type 执行资料 = Readonly<{
  需求: string
  流水线: 流水线
  记录: 写作记录
  原正文: string | null
  正文: string | null
  库: 理论库
  抽: 抽签
  作答方: 作答方
  进度回调: (进度: 写作进度) => void
}>

function 转换JSONSchema(模式: z.ZodTypeAny): Record<string, unknown> {
  let 副本: Record<string, unknown> = { ...z.toJSONSchema(模式) }
  delete 副本['$schema']
  return 副本
}

function 附加JSON格式要求(提问: string, 模式: z.ZodTypeAny, 前置说明?: string): string {
  let 结构文本 = JSON.stringify(转换JSONSchema(模式))
  let 说明行 = 前置说明 === undefined ? '' : `${前置说明}\n\n`
  return `${提问}\n\n${说明行}请严格按照以下 JSON Schema 输出单个合法 JSON 对象，不要附加代码块或额外解释：\n${结构文本}`
}

class 流水线执行器 {
  private readonly 资料: 执行资料
  private readonly 问: 提问器
  private 记录: 写作记录
  private 正文: string | null
  private 当前: { 名称: string; 状态: '运行中' | '失败' } | null = null

  public constructor(资料: 执行资料) {
    this.资料 = 资料
    this.记录 = 资料.记录
    this.正文 = 资料.正文
    this.问 = new 提问器(资料.作答方, (消息): void => this.通知(消息))
  }

  public async 执行(): Promise<写作结果> {
    this.通知(null)
    for (let 节点 of this.资料.流水线.节点列表) {
      if (this.记录.产物表[节点.名称] !== undefined) continue
      let 预备上下文 = this.构造上下文()
      if (节点.是否跳过?.(预备上下文) === true) continue
      await this.做一步(节点.名称, async () => {
        let 上下文 = this.构造上下文()
        let 提示 = 节点.构建提问(上下文)
        let 说明 = 节点.构建日志说明?.(上下文)
        let 产物 = await this.执行节点(节点, 上下文, 提示, 说明)
        this.记录 = { ...this.记录, 产物表: { ...this.记录.产物表, [节点.名称]: 产物 } }
        if (节点.是成稿 === true && 产物.类型 === '文本') {
          this.正文 = 产物.内容
        }
      })
    }
    if (this.正文 === null) throw new Error('步骤都已做完，但没有写出正文')
    return { text: this.正文, 记录: this.记录 }
  }

  private async 执行节点(
    节点: 流水线节点,
    上下文: 节点上下文,
    提示: string,
    说明: string | undefined,
  ): Promise<节点产物> {
    let 方式 = 节点.执行方式
    let 构建问题 = (实际提示: string): { 阶段: string; 提示: string; 说明?: string } => ({
      阶段: 节点.名称,
      提示: 实际提示,
      ...(说明 === undefined ? {} : { 说明 }),
    })
    switch (方式.类型) {
      case '抽签': {
        let 回答Schema = z
          .object({
            答们: z
              .array(z.string().min(1).describe('一个具体的候选方案'))
              .length(方式.候选数)
              .describe(`共 ${String(方式.候选数)} 个互不相同的候选方案`),
          })
          .strict()
        let 实际提示 = 附加JSON格式要求(
          提示,
          回答Schema,
          `请给出 ${String(方式.候选数)} 个不同的候选回答，摆在一起能一眼看出是不同的角度。`,
        )
        let 回答 = await this.问.问JSON(构建问题(实际提示), 回答Schema)
        return { 类型: '抽签', 答们: 回答.答们, 抽到: 抽一个(回答.答们, this.资料.抽).序号 }
      }
      case '文本': {
        let 清理 = 方式.清理 ?? 读出非空文字
        let 内容 = await this.问.问文字(构建问题(提示), 清理)
        return { 类型: '文本', 内容 }
      }
      case 'JSON': {
        let 实际提示 = 附加JSON格式要求(提示, 方式.模式)
        let 结果: unknown = await this.问.问JSON(构建问题(实际提示), 方式.模式)
        let 内容 = 方式.格式化 === undefined ? JSON.stringify(结果, null, 2) : 方式.格式化(结果)
        return { 类型: '文本', 内容 }
      }
      case '改写': {
        let 原文 = 方式.原文来源(上下文)
        let 改后 = 原文
        let 实际提示 = 附加JSON格式要求(提示, 文章改动Schema)
        await this.问.问JSON(构建问题(实际提示), 文章改动Schema, ({ 替换列表 }) => {
          改后 = 应用文章改动(原文, 替换列表)
          return 检查文章(改后)
        })
        return { 类型: '文本', 内容: 改后 }
      }
    }
  }

  private 构造上下文(): 节点上下文 {
    let { 需求, 原正文, 库 } = this.资料
    let 搭配 = this.记录.搭配
    let 种子词 = this.记录.种子词
    let 必须有搭配 = (): NonNullable<typeof 搭配> => {
      if (搭配 === null) throw new Error('当前流水线没有配置理论搭配')
      return 搭配
    }
    return {
      需求,
      原正文,
      当前正文: this.正文,
      搭配,
      种子词,
      取维度做法: (方面列表): string => 库.写做法(必须有搭配(), 方面列表),
      取理论提示: (岗位): string => {
        if (岗位 !== '切入点') throw new Error('当前仅支持取切入点理论提示')
        return 库.取切入点提示(必须有搭配().切入点)
      },
      取理论出处: (岗位): string => 库.取出处(必须有搭配()[岗位]),
      取产物: (节点名称): 节点产物 | undefined => this.记录.产物表[节点名称],
      取抽中项: (节点名称): string => 取抽签选中项(this.记录.产物表[节点名称], 节点名称),
      取文本产物: (节点名称): string => 取文本内容(this.记录.产物表[节点名称], 节点名称),
    }
  }

  private async 做一步<结果>(名称: string, 做: () => Promise<结果>): Promise<结果> {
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

  private 通知(新消息: 对话消息 | null): void {
    this.资料.进度回调({ 步骤列表: this.描述步骤(), 记录: this.记录, 正文: this.正文, 新消息 })
  }

  private 描述步骤(): 步骤进度[] {
    let 上下文 = this.构造上下文()
    return this.资料.流水线.节点列表
      .filter((节点) => 节点.是否跳过?.(上下文) !== true)
      .map((节点) => {
        let 产物 = this.记录.产物表[节点.名称]
        let 参数 = 节点.构建参数 === undefined ? {} : 节点.构建参数(上下文, 产物)
        return {
          名称: 节点.名称,
          用途: 节点.用途,
          参数,
          状态: this.当前?.名称 === 节点.名称 ? this.当前.状态 : 产物 !== undefined ? '完成' : '等待',
          耗时毫秒: this.记录.耗时[节点.名称] ?? null,
        }
      })
  }
}

function 读出非空文字(原文: string): string {
  let 文字 = 原文.trim()
  if (文字 === '') throw new Error('回答是空的')
  return 文字
}
