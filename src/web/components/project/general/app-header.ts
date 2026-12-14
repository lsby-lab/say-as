import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'

export type 应用项栏配置 = {
  /** 内层内容的最大宽度, 默认 100% */
  最大宽度?: string
  /** 投影到右侧导航区的内容 */
  导航内容?: HTMLElement
  /** 是否在左侧显示工作室标志与分隔符, 默认 false */
  显示工作室标志?: boolean
}
type 发出事件类型 = {}
type 监听事件类型 = {}

export class 应用项栏组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-app-header', this)
  }

  private 配置: 应用项栏配置

  public constructor(配置: 应用项栏配置 = {}) {
    super()
    this.配置 = 配置
    if (配置.导航内容 !== undefined) this.append(配置.导航内容)
  }

  protected override async 当加载时(): Promise<void> {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'block'
    宿主样式.width = '100%'

    let 显示工作室 = this.配置.显示工作室标志 === true || this.getAttribute('显示工作室标志') === 'true'

    let 响应式样式 = 创建元素('style', {
      textContent: `
        .studio-link {
          display: inline-flex;
          align-items: center;
          width: 28px;
          height: 28px;
          transition: transform 0.2s ease, opacity 0.2s ease;
        }
        .studio-link:hover {
          transform: scale(1.08);
        }
        .studio-link img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        .studio-sep {
          padding: 0 2px;
          color: var(--次要文字颜色);
          opacity: 0.45;
          font-size: 16px;
          font-weight: 700;
          user-select: none;
          font-family: monospace;
        }
        @media (max-width: 768px) {
          header {
            padding: 0 16px !important;
            height: 56px !important;
          }
          header > div {
            gap: 8px !important;
          }
        }
        @media (max-width: 680px) {
          .studio-link, .studio-sep {
            display: none !important;
          }
        }
      `,
    })

    let 图标 = 创建元素('img', {
      src: new URL('../../../../../public/favicon.svg', import.meta.url).href,
      style: { width: '28px', height: '28px', borderRadius: '6px', objectFit: 'contain' },
    })
    let 标志 = 创建元素('a', {
      href: './landing.html',
      style: {
        fontSize: '20px',
        fontWeight: '700',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        cursor: 'pointer',
        textDecoration: 'none',
        color: 'inherit',
        letterSpacing: '-0.5px',
      },
      children: [图标, 创建元素('span', { textContent: 'Say As' })],
    })
    let 左侧品牌区: HTMLElement = 标志
    if (显示工作室 === true) {
      let 工作室链接 = 创建元素('a', {
        className: 'studio-link',
        href: 'https://hbybyyang.cn/',
        target: '_blank',
        rel: 'noreferrer',
        ariaLabel: '访问科达雅软件工作室主页',
        children: 创建元素('img', {
          src: new URL('../../../../../public/kedaya-logo.svg', import.meta.url).href,
          alt: '科达雅软件工作室',
        }),
      })
      let 分隔符 = 创建元素('span', { className: 'studio-sep', textContent: '×', ariaHidden: 'true' })
      左侧品牌区 = 创建元素('div', {
        style: { display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: '0' },
        children: [工作室链接, 分隔符, 标志],
      })
    }

    let 导航容器 = 创建元素('div', {
      style: { display: 'flex', gap: '20px', alignItems: 'center' },
      children: 创建元素('slot'),
    })
    let 内层 = 创建元素('div', {
      style: {
        width: '100%',
        maxWidth: this.配置.最大宽度 ?? '100%',
        margin: '0 auto',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      children: [左侧品牌区, 导航容器],
    })
    let 顶栏 = 创建元素('header', {
      style: {
        width: '100%',
        height: '64px',
        padding: '0 32px',
        display: 'flex',
        alignItems: 'center',
        borderBottom: '1px solid var(--边框颜色)',
        boxSizing: 'border-box',
        backgroundColor: 'var(--背景颜色)',
        flexShrink: 0,
        zIndex: 100,
        fontFamily: 'var(--字体家族)',
      },
      children: [响应式样式, 内层],
    })

    this.shadow.append(顶栏)
  }
}
