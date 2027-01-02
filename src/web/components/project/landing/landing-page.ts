import { 组件基类 } from '../../../base/base'
import { 创建元素 } from '../../../global/tools/create-element'
import { 创建落地页页脚 } from './landing-footer'
import { 落地页全体样式, 落地页基础样式 } from './landing-style'
import { 首屏换语气组件 } from './opening-demo'
import { 文本对照组件 } from './works-gallery'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 落地页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-landing-page', this)
  }

  protected override 当加载时(): void {
    this.获得宿主样式().display = 'block'

    this.shadow.append(
      创建元素('style', { textContent: 落地页基础样式 + 落地页全体样式 }),
      创建元素('main', { children: [new 首屏换语气组件(), new 文本对照组件()] }),
      创建落地页页脚(),
    )
  }
}
