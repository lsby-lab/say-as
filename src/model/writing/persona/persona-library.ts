import { 抽一个, type 抽签 } from '../theory/theory-library'
import { 种子词列表 } from './seed-words'

export let 不使用人格塑造 = '不使用'

export class 人格库 {
  private readonly 种子词们: readonly string[]

  public constructor(种子词们: readonly string[] = 种子词列表) {
    this.种子词们 = 种子词们
  }

  public 列出可选(): string[] {
    return [...this.种子词们]
  }

  public 选用种子词(指定: string | undefined, 抽: 抽签): string | null {
    if (指定 === 不使用人格塑造) return null
    if (指定 === undefined || 指定 === '') return 抽一个(this.种子词们, 抽).值
    if (this.种子词们.includes(指定) === false) {
      throw new Error(`未知种子词：「${指定}」，可选：${this.列出可选().join('、')}`)
    }
    return 指定
  }
}
