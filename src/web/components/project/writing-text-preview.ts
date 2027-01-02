import { 组件基类 } from '../../base/base'
import { 成功提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 普通按钮 } from '../general/base/base-button'
import { 滚动容器 } from '../general/base/scroll-container'

type 发出事件类型 = { 切换展开: { 已展开: boolean } }
type 监听事件类型 = {}

let 预览样式 = `
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--间距-2);
    padding: var(--间距-2) var(--间距-3);
    border-bottom: 1px solid var(--边框颜色);
  }
  .meta { font-size: 12px; color: var(--次要文字颜色); }
  .actions { display: flex; flex-wrap: wrap; gap: var(--间距-2); }
  .article-wrap { padding: var(--间距-5) var(--间距-6); }
  article {
    max-width: 72ch;
    margin: 0 auto;
    overflow-wrap: anywhere;
    font-size: 15px;
    line-height: 1.9;
    color: var(--文字颜色);
  }
  article p { margin: 0 0 1em; white-space: pre-wrap; }
  article :is(h1, h2, h3) { margin: 0.8em 0 0.4em; line-height: 1.4; }
`

/** 在独立分栏中显示成稿正文，支持字数统计、展开、复制与导出。 */
export class 写作正文预览组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-writing-text-preview', this)
  }

  private 正文 = ''
  private 已展开 = false
  private 字数标签 = 创建元素('span', { className: 'meta' })
  private 展开按钮: 普通按钮
  private 正文容器 = 创建元素('article')
  private 滚动 = new 滚动容器()

  public constructor() {
    super()
    this.展开按钮 = new 普通按钮({ 文本: '展开', 点击处理函数: (): void => this.设置展开(this.已展开 === false) })
  }

  public 设置正文(正文: string, 标题: string): void {
    if (this.正文 !== 正文) {
      this.正文 = 正文
      let 段落 = 正文.split(/\r?\n\s*\r?\n/u).flatMap((段) =>
        段.split(/\r?\n(?=#{1,6}\s)/u).flatMap((项) => {
          let [整行, 标记, 标题文本] = /^(#{1,6})[ \t]+([^\r\n]+)/u.exec(项) ?? []
          if (整行 === undefined || 标记 === undefined || 标题文本 === undefined) {
            return [创建元素('p', { textContent: 项 })]
          }
          let 标签: 'h1' | 'h2' | 'h3' = 标记.length === 1 ? 'h1' : 标记.length === 2 ? 'h2' : 'h3'
          let 余文 = 项.slice(整行.length).trim()
          return [
            创建元素(标签, { textContent: 标题文本 }),
            ...(余文 === '' ? [] : [创建元素('p', { textContent: 余文 })]),
          ]
        }),
      )
      this.正文容器.replaceChildren(...段落)
      this.滚动.获得滚动元素().scrollTop = 0
    }
    let 非空字符 = 正文.replace(/\s+/gu, '').length
    this.字数标签.textContent = `${标题} · ${String(非空字符)} 字`
  }

  public 收起(): void {
    this.设置展开(false)
  }

  protected override 当加载时(): void {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'flex'
    宿主样式.flexDirection = 'column'
    宿主样式.minWidth = '0'
    宿主样式.minHeight = '0'

    let 工具栏 = 创建元素('div', {
      className: 'toolbar',
      children: [
        this.字数标签,
        创建元素('div', {
          className: 'actions',
          children: [
            new 普通按钮({
              文本: '复制正文',
              点击处理函数: async (): Promise<void> => {
                await navigator.clipboard.writeText(this.正文)
                成功提示('已复制正文')
              },
            }),
            new 普通按钮({ 文本: '导出', 点击处理函数: (): void => this.导出文件() }),
            this.展开按钮,
          ],
        }),
      ],
    })

    this.滚动.style.flex = '1 1 0'
    this.滚动.style.minHeight = '0'
    this.滚动.replaceChildren(创建元素('div', { className: 'article-wrap', children: this.正文容器 }))

    this.shadow.replaceChildren(创建元素('style', { textContent: 预览样式 }), 工具栏, this.滚动)
  }

  private 设置展开(展开: boolean): void {
    if (this.已展开 === 展开) return
    this.已展开 = 展开
    this.展开按钮.设置文本(展开 ? '收起' : '展开')
    this.派发事件('切换展开', { 已展开: 展开 })
  }

  private 导出文件(): void {
    let 二进制 = new Blob([this.正文], { type: 'text/plain;charset=utf-8' })
    let 链接 = URL.createObjectURL(二进制)
    let 下载 = 创建元素('a', { href: 链接, download: 'article.txt' })
    下载.click()
    URL.revokeObjectURL(链接)
  }
}
