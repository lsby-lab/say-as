import { 组件基类 } from '../../../base/base'
import { 创建元素, 应用样式 } from '../../../global/tools/create-element'
import { 增强样式类型 } from '../../../global/types/style'
import { 创建图标, 图标名称 } from '../../general/base/icon'
import { 应用项栏组件 } from '../general/app-header'
import { 创建落地页页脚 } from './landing-footer'
import { 文风演示组件 } from './style-demo'

type 发出事件类型 = {}
type 监听事件类型 = {}

let 样式集 = {
  容器: {
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    color: 'var(--文字颜色)',
    fontFamily: 'var(--字体家族)',
    background: 'var(--背景颜色)',
    position: 'relative',
  },
  背景装饰: {
    position: 'absolute',
    top: '-10%',
    right: '-5%',
    width: '60vw',
    height: '60vw',
    background: 'radial-gradient(circle, var(--主色调-极淡) 0%, transparent 70%)',
    filter: 'blur(100px)',
    zIndex: '0',
    pointerEvents: 'none',
    opacity: '0.8',
  },
  Hero: {
    maxWidth: '1200px',
    padding: '96px 24px 64px 24px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    zIndex: '10',
  },
  标题: {
    fontSize: 'clamp(2.4rem, 5.5vw, 4rem)',
    fontWeight: '800',
    lineHeight: '1.2',
    margin: '0 0 24px 0',
    letterSpacing: '-0.03em',
    color: 'var(--文字颜色)',
  },
  描述: { fontSize: '18px', color: 'var(--次要文字颜色)', maxWidth: '660px', margin: '0 0 44px 0', lineHeight: '1.8' },
  内容区: {
    width: '100%',
    maxWidth: '1200px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    zIndex: '10',
    paddingBottom: '100px',
  },
  预览容器: { width: '100%', padding: '0 24px', boxSizing: 'border-box', marginBottom: '88px' },
  预览框: {
    width: '100%',
    borderRadius: '24px',
    overflow: 'hidden',
    border: '1px solid var(--边框颜色)',
    backgroundColor: 'var(--卡片背景颜色)',
    boxShadow: '0 32px 80px rgba(0, 0, 0, 0.08)',
    position: 'relative',
  },
  特性网格: {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '24px',
    padding: '0 24px',
    boxSizing: 'border-box',
  },
  特性卡片: {
    padding: '36px',
    backgroundColor: 'rgba(var(--主色调-rgb), 0.03)',
    borderRadius: '24px',
    border: '1px solid var(--边框颜色)',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    transition: 'all 0.3s ease',
  },
} as const

let 页面样式 = `
  .landing-container {
    overflow: clip;
  }
  .landing-footer a {
    color: inherit;
    text-decoration: none;
    transition: color 0.2s ease;
  }
  .landing-footer a:hover {
    color: var(--主色调);
  }
  .landing-records {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 16px;
  }
  .landing-police {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .landing-police img {
    width: 14px;
    height: 14px;
  }
  .glass-card {
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }
  .glass-card:hover {
    border-color: var(--主色调);
    transform: translateY(-4px);
    box-shadow: 0 12px 30px var(--深阴影颜色);
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .animate-fade-in {
    animation: fadeIn 0.8s ease-out forwards;
  }
  @media (max-width: 768px) {
    .landing-footer {
      flex-direction: column !important;
      text-align: center !important;
    }
    .landing-records {
      justify-content: center !important;
    }
    .hero-buttons {
      flex-direction: column !important;
      align-items: stretch !important;
      width: 100% !important;
      padding: 0 24px !important;
      box-sizing: border-box !important;
    }
    .hero-buttons a {
      text-align: center !important;
      justify-content: center !important;
    }
    .hero-title {
      font-size: 2.3rem !important;
      padding: 0 12px !important;
    }
    .hero-desc {
      font-size: 16px !important;
      padding: 0 16px !important;
    }
    .landing-hero {
      padding-top: 56px !important;
      padding-bottom: 40px !important;
    }
    .preview-container {
      padding: 0 16px !important;
      margin-bottom: 56px !important;
    }
  }
`

let 特性列表: { 图标: 图标名称; 标题: string; 描述: string }[] = [
  {
    图标: 'file',
    标题: '语料切分与示例池',
    描述: '直接粘贴参考文章或对话摘录，自动按句式节奏切分为高质量片段；支持随时启用、停用与微调每一条例句。',
  },
  {
    图标: 'check',
    标题: '心理学透镜与 AI 扩写',
    描述: '结合心理学文风透镜提取性格特质、表达动机与互动姿态，用 AI 批量扩写风格一致的多场景例句，告别模板化 AI 腔。',
  },
  {
    图标: 'copy',
    标题: 'MCP 协议无缝注入',
    描述: '将沉淀好的角色语料库以标准 MCP 服务暴露给任意客户端，随时按角色动态抽样风格提示词，让每个回答都有灵魂。',
  },
]

function 设置悬停样式(元素: HTMLElement, 悬停样式: 增强样式类型, 离开样式: 增强样式类型): void {
  元素.onmouseenter = (): void => 应用样式(元素, 悬停样式)
  元素.onmouseleave = (): void => 应用样式(元素, 离开样式)
}

export class 落地页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-page', this)
  }

  private 演示区容器: HTMLElement | null = null
  private 特性区容器: HTMLElement | null = null

  protected override async 当加载时(): Promise<void> {
    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'block'
    宿主样式.width = '100%'
    宿主样式.minHeight = '100vh'
    宿主样式.backgroundColor = 'var(--背景颜色)'
    this.渲染()
  }

  private 跳转到工作台(): void {
    window.location.assign('./main.html')
  }

  private 滚动到区域(元素: HTMLElement | null): void {
    元素?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  private 创建导航(): HTMLDivElement {
    let 导航链接样式: 增强样式类型 = {
      fontSize: '15px',
      color: 'var(--次要文字颜色)',
      cursor: 'pointer',
      textDecoration: 'none',
    }
    let 演示链接 = 创建元素('a', {
      textContent: '效果对比',
      style: 导航链接样式,
      onclick: (): void => this.滚动到区域(this.演示区容器),
    })
    设置悬停样式(演示链接, { color: 'var(--主色调)' }, { color: 'var(--次要文字颜色)' })

    let 特性链接 = 创建元素('a', {
      textContent: '核心特性',
      style: 导航链接样式,
      onclick: (): void => this.滚动到区域(this.特性区容器),
    })
    设置悬停样式(特性链接, { color: 'var(--主色调)' }, { color: 'var(--次要文字颜色)' })

    let 开始链接 = 创建元素('a', {
      textContent: '进入工作台',
      onclick: (): void => this.跳转到工作台(),
      style: {
        borderRadius: '10px',
        padding: '8px 20px',
        fontSize: '14px',
        backgroundColor: 'var(--主色调)',
        color: 'white',
        textDecoration: 'none',
        fontWeight: '600',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s',
        cursor: 'pointer',
      },
    })
    设置悬停样式(开始链接, { opacity: '0.9' }, { opacity: '1' })
    return 创建元素('div', {
      style: { display: 'flex', gap: '18px', alignItems: 'center' },
      children: [演示链接, 特性链接, 开始链接],
    })
  }

  private 创建Hero(): HTMLElement {
    let 开始按钮 = 创建元素('a', {
      textContent: '进入工作台',
      onclick: (): void => this.跳转到工作台(),
      style: {
        height: '52px',
        padding: '0 32px',
        fontSize: '16px',
        borderRadius: '12px',
        backgroundColor: 'var(--主色调)',
        color: 'white',
        textDecoration: 'none',
        fontWeight: '700',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s',
        cursor: 'pointer',
      },
    })
    设置悬停样式(
      开始按钮,
      { opacity: '0.9', transform: 'translateY(-2px)', boxShadow: '0 8px 20px rgba(var(--主色调-rgb), 0.25)' },
      { opacity: '1', transform: 'translateY(0)', boxShadow: 'none' },
    )

    let 演示按钮 = 创建元素('a', {
      textContent: '查看效果对比',
      onclick: (): void => this.滚动到区域(this.演示区容器),
      style: {
        height: '52px',
        padding: '0 32px',
        fontSize: '16px',
        borderRadius: '12px',
        border: '1px solid rgba(var(--主色调-rgb), 0.3)',
        backgroundColor: 'rgba(var(--主色调-rgb), 0.08)',
        color: 'var(--文字颜色)',
        textDecoration: 'none',
        fontWeight: '600',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s',
        cursor: 'pointer',
      },
    })
    设置悬停样式(
      演示按钮,
      { backgroundColor: 'rgba(var(--主色调-rgb), 0.15)', borderColor: 'var(--主色调)', transform: 'translateY(-2px)' },
      {
        backgroundColor: 'rgba(var(--主色调-rgb), 0.08)',
        borderColor: 'rgba(var(--主色调-rgb), 0.3)',
        transform: 'translateY(0)',
      },
    )

    return 创建元素('section', {
      style: 样式集.Hero,
      className: 'animate-fade-in landing-hero',
      children: [
        创建元素('h1', { style: 样式集.标题, className: 'hero-title', textContent: '让 AI 用「TA 的口吻」说话' }),
        创建元素('p', {
          style: 样式集.描述,
          className: 'hero-desc',
          textContent:
            '把零散的角色语料整理为可复用的文风示例池，通过心理学文风透镜提炼神韵，并以 MCP 协议实时注入你的 AI 对话。',
        }),
        创建元素('div', {
          style: { display: 'flex', gap: '16px' },
          className: 'hero-buttons',
          children: [开始按钮, 演示按钮],
        }),
      ],
    })
  }

  private 创建行动区(): HTMLElement {
    let 行动按钮 = 创建元素('a', {
      textContent: '立即开始整理语料',
      onclick: (): void => this.跳转到工作台(),
      style: {
        height: '56px',
        padding: '0 48px',
        fontSize: '17px',
        borderRadius: '12px',
        backgroundColor: 'var(--主色调)',
        color: 'white',
        textDecoration: 'none',
        fontWeight: '700',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s',
        cursor: 'pointer',
      },
    })
    设置悬停样式(
      行动按钮,
      { opacity: '0.9', transform: 'translateY(-2px)', boxShadow: '0 8px 25px rgba(var(--主色调-rgb), 0.3)' },
      { opacity: '1', transform: 'translateY(0)', boxShadow: 'none' },
    )
    return 创建元素('section', {
      style: {
        width: '100%',
        padding: '100px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        backgroundColor: 'var(--次要背景颜色)',
        textAlign: 'center',
        boxSizing: 'border-box',
      },
      children: [
        创建元素('h2', {
          style: { fontSize: '32px', fontWeight: '800', margin: '0 0 18px 0' },
          textContent: '为每个角色建立专属的表达灵魂',
        }),
        创建元素('p', {
          style: { fontSize: '17px', color: 'var(--次要文字颜色)', margin: '0 0 40px 0', maxWidth: '600px' },
          textContent: '从几句代表性的台词或段落开始，让 AI 学会真正贴合人设的语气、节奏与口癖。',
        }),
        行动按钮,
      ],
    })
  }

  private 渲染(): void {
    this.演示区容器 = 创建元素('section', {
      style: { ...样式集.预览容器, animationDelay: '0.2s', scrollMarginTop: '24px' },
      className: 'animate-fade-in preview-container',
      children: 创建元素('div', { style: 样式集.预览框, className: 'preview-box', children: new 文风演示组件() }),
    })

    this.特性区容器 = 创建元素('section', {
      style: { ...样式集.特性网格, animationDelay: '0.4s', scrollMarginTop: '24px' },
      className: 'animate-fade-in',
      children: 特性列表.map((特性) =>
        创建元素('div', {
          style: 样式集.特性卡片,
          className: 'glass-card',
          children: [
            创建元素('div', {
              style: {
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: 'rgba(var(--主色调-rgb), 0.1)',
                color: 'var(--主色调)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              },
              children: 创建图标(特性.图标, 22),
            }),
            创建元素('h3', { style: { fontSize: '20px', fontWeight: '700', margin: '0' }, textContent: 特性.标题 }),
            创建元素('p', {
              style: { fontSize: '15px', color: 'var(--次要文字颜色)', lineHeight: '1.7', margin: '0' },
              textContent: 特性.描述,
            }),
          ],
        }),
      ),
    })

    let 内容区 = 创建元素('div', {
      style: 样式集.内容区,
      children: [this.创建Hero(), this.演示区容器, this.特性区容器],
    })

    let 容器 = 创建元素('div', {
      style: 样式集.容器,
      className: 'landing-container',
      children: [
        创建元素('style', { textContent: 页面样式 }),
        创建元素('div', { style: 样式集.背景装饰 }),
        创建元素('div', {
          style: {
            ...样式集.背景装饰,
            left: '-10%',
            top: '40%',
            background: 'radial-gradient(circle, rgba(var(--主色调-rgb), 0.08) 0%, transparent 70%)',
          },
        }),
        new 应用项栏组件({ 最大宽度: '1200px', 导航内容: this.创建导航(), 显示工作室标志: true }),
        内容区,
        this.创建行动区(),
        创建落地页页脚(),
      ],
    })

    this.shadow.replaceChildren(容器)
  }
}
