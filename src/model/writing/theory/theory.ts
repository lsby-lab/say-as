/** 一篇文章的写作分成这几个方面，每个方面交给一份理论管。 */
export let 方面说明 = {
  结构与衔接: '整篇先讲什么后讲什么，段落之间怎么过渡，哪里收紧、哪里留白、哪里呼应',
  语气与用词: '句式长短、口语或书面感、态度克制或外放、修辞与用词的分寸',
  内容与细节: '挑哪些事写、哪些省掉不写，动作、场景、心理与感官细节写到多细',
  对话与视角: '由谁来讲、站在哪看，人物开口怎么接话、留多少潜台词、什么时候转述',
} as const

export type 做法方面 = keyof typeof 方面说明
export let 做法方面列表 = [
  '结构与衔接',
  '语气与用词',
  '内容与细节',
  '对话与视角',
] as const satisfies readonly 做法方面[]

/** 领头的理论先问自己一个问题，由答案定下切入点，再按步骤想出整篇怎么讲。 */
export type 领头问法 = Readonly<{
  可用作主线: boolean
  先问: string
  步骤: readonly Readonly<{ 做什么: string; 交出什么: string }>[]
}>

export type 理论做法 = Readonly<{ 可用作主线: boolean; 条目: readonly string[] }>

/**
 * 一份写作理论，以及由它翻成的大白话做法。
 * 没有填的岗位表示不负责该方面；“可用作主线”的才会被自动抽中。
 */
export type 理论资料 = Readonly<{
  名称: string
  /** 理论来源说明，只在查阅或整理时使用，不会直接作为术语要求模型。 */
  原话: string
  领头?: 领头问法
  做法: Readonly<Partial<Record<做法方面, 理论做法>>>
}>
