import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 创建落地页页脚 } from './landing-footer'
import { 落地页全体样式, 落地页基础样式 } from './landing-style'
import { 首屏换语气组件 } from './opening-demo'

type 发出事件类型 = {}
type 监听事件类型 = {}

function 读取当前主题(): 'light' | 'dark' {
  let 属性值 = document.documentElement.getAttribute('data-theme')
  if (属性值 === 'dark' || 属性值 === 'light') return 属性值
  let 存储值 = window.localStorage.getItem('theme')
  if (存储值 === 'dark' || 存储值 === 'light') return 存储值
  let 系统深色 = window.matchMedia('(prefers-color-scheme: dark)').matches
  return 系统深色 === true ? 'dark' : 'light'
}

function 应用主题(主题: 'light' | 'dark', 切换按钮: HTMLButtonElement): void {
  document.documentElement.setAttribute('data-theme', 主题)
  window.localStorage.setItem('theme', 主题)
  切换按钮.textContent = 主题 === 'dark' ? '亮色' : '暗色'
}

function 创建角落工具栏(): HTMLElement {
  let 切换按钮 = 创建元素('button', { type: 'button', className: 'corner-btn' })
  应用主题(读取当前主题(), 切换按钮)
  切换按钮.onclick = (): void => {
    let 下一个: 'light' | 'dark' = 读取当前主题() === 'dark' ? 'light' : 'dark'
    应用主题(下一个, 切换按钮)
  }

  return 创建元素('div', {
    className: 'corner-tools',
    children: [
      切换按钮,
      创建元素('span', { className: 'corner-sep', ariaHidden: 'true' }),
      创建元素('a', { className: 'corner-link', href: './login.html', textContent: '登录' }),
    ],
  })
}

export class 落地页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-page', this)
  }

  protected override 当加载时(): void {
    this.获得宿主样式().display = 'block'

    this.shadow.append(
      创建元素('style', { textContent: 落地页基础样式 + 落地页全体样式 }),
      创建角落工具栏(),
      创建元素('main', { children: new 首屏换语气组件() }),
      创建落地页页脚(),
    )
  }
}
