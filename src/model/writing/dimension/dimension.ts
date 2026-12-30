import type { 理论资料 } from '../theory/theory'

/** 某份理论在当前维度下的具体提示词。 */
export type 维度理论项 = Readonly<{ 理论: 理论资料; 提示词: readonly string[] }>

/** 一个写作维度，以及归属该维度的全部理论和各自对应的提示词。 */
export type 维度资料 = Readonly<{ 名称: string; 说明: string; 理论列表: readonly 维度理论项[] }>
