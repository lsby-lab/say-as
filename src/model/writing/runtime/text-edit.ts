import { z } from 'zod'

export let 文章改动Schema = z
  .object({
    替换列表: z
      .array(
        z
          .object({
            原文: z.string().min(1).describe('从稿件里逐字抄出的片段，在稿件中只出现一次'),
            新文: z.string().describe('替换后的文字，删除该片段则填空字符串'),
          })
          .strict(),
      )
      .describe('按顺序执行的局部替换列表'),
  })
  .strict()

export let 查看结果Schema = z
  .object({
    问题列表: z.array(z.string()),
    替换列表: z.array(z.object({ 原文: z.string().min(1), 新文: z.string() }).strict()),
  })
  .strict()

export type 文章替换项 = Readonly<{ 原文: string; 新文: string }>

export function 取出正文(原文: string): string {
  let 文本 = 原文.trim()
  let 代码块 = /^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n```\s*$/u.exec(文本)
  if (代码块 !== null && 代码块[1] !== undefined) 文本 = 代码块[1].trim()
  if (文本 === '') throw new Error('正文是空的')
  return 文本
}

export function 应用文章改动(原正文: string, 替换列表: readonly 文章替换项[]): string {
  let 当前 = 原正文
  for (let [序号, 项] of 替换列表.entries()) {
    let 首次 = 当前.indexOf(项.原文)
    if (首次 < 0) throw new Error(`第 ${String(序号 + 1)} 处替换没有找到原文：「${项.原文.slice(0, 60)}」`)
    if (当前.indexOf(项.原文, 首次 + 1) >= 0) {
      throw new Error(
        `第 ${String(序号 + 1)} 处替换的原文在文中出现了多次，请多带几个前后字：「${项.原文.slice(0, 60)}」`,
      )
    }
    当前 = `${当前.slice(0, 首次)}${项.新文}${当前.slice(首次 + 项.原文.length)}`
  }
  return 当前
}

export function 检查文章(正文: string): string[] {
  let 问题: string[] = []
  if (正文.trim() === '') 问题.push('改完后的正文是空的')
  return 问题
}
