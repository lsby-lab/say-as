import { 创建元素 } from '../../../global/tools/create-element'
import { 语气演进列表 } from './opening-demo-data'

type 台词 = { 名称: string; 话: string }
type 首屏元素 = { 根: HTMLElement; 封面: HTMLElement; 标题后半: HTMLElement; 圆印: SVGSVGElement }

let 打字间隔 = 65
let 停留拍数 = 36

/** 把一句话拆成逐字的行内块，供入场与跳动动画错开时间。 */
export function 创建字串(文本: string, 起始序号: number): HTMLElement[] {
  return Array.from(文本).map((字, 序号) => {
    let 节点 = 创建元素('span', { className: 'char', textContent: 字 })
    节点.style.setProperty('--i', String(起始序号 + 序号))
    return 节点
  })
}

function 取台词列表(): 台词[] {
  return 语气演进列表
    .filter((档) => 档.是否分栏 === true)
    .map((档) => {
      let 首段 = 档.右栏段落[0]
      if (首段 === undefined) throw new Error(`缺少改写段落：${档.名称}`)
      let 首句 = 首段.split(/(?<=[。？！])/u)[0]
      if (首句 === undefined) throw new Error(`改写段落为空：${档.名称}`)
      return { 名称: 档.名称, 话: 首句 }
    })
}

/** 首屏的言说气泡轮流用各种语气说话，标题和圆印跟着响应。返回清理函数。 */
export function 启动首屏动效({ 根, 封面, 标题后半, 圆印 }: 首屏元素): () => void {
  let 台词列表 = 取台词列表()
  let 名称 = 创建元素('p', { className: 'bubble-name' })
  let 正文 = 创建元素('p', { className: 'bubble-text' })
  let 气泡 = 创建元素('div', { className: 'bubble', ariaHidden: 'true', children: [名称, 正文] })
  封面.append(气泡)

  let 序号 = 0
  let 拍数 = 0
  let 取台词 = (): 台词 => {
    let 项 = 台词列表[序号]
    if (项 === undefined) throw new Error(`缺少第 ${String(序号)} 句台词`)
    return 项
  }
  let 换人 = (): void => {
    名称.textContent = 取台词().名称
    标题后半.dataset['tone'] = String(序号)
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    名称.textContent = 取台词().名称
    正文.textContent = 取台词().话
    return (): void => 气泡.remove()
  }

  换人()
  // 先等入场动画走完再开口
  拍数 = -20
  let 计时 = window.setInterval((): void => {
    if (document.hidden || 根.classList.contains('is-text-mode')) return
    拍数 += 1
    let 字列表 = Array.from(取台词().话)
    if (拍数 <= 字列表.length) {
      正文.textContent = 字列表.slice(0, Math.max(0, 拍数)).join('')
      return
    }
    if (拍数 < 字列表.length + 停留拍数) return
    序号 = (序号 + 1) % 台词列表.length
    拍数 = 0
    正文.textContent = ''
    换人()
    气泡.animate([{ scale: 0.92 }, { scale: 1.03 }, { scale: 1 }], { duration: 360, easing: 'ease-out' })
    Array.from(标题后半.children).forEach((字, 位置) => {
      字.animate([{ translate: '0 0' }, { translate: '0 -.12em' }, { translate: '0 0' }], {
        duration: 420,
        delay: 位置 * 60,
        easing: 'ease-out',
      })
    })
  }, 打字间隔)

  根.onpointermove = (事件: PointerEvent): void => {
    let 框 = 根.getBoundingClientRect()
    let x = (事件.clientX - 框.left) / 框.width - 0.5
    let y = (事件.clientY - 框.top) / 框.height - 0.5
    圆印.style.translate = `${String(x * -28)}px ${String(y * -20)}px`
  }

  return (): void => {
    window.clearInterval(计时)
    根.onpointermove = null
    气泡.remove()
  }
}
