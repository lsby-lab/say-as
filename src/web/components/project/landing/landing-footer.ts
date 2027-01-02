import { 创建元素 } from '../../../global/tools/create-element'
import { 查找域名备案配置 } from './landing-records'

let 公安备案图标 = new URL('../../../../../public/police-badge.svg', import.meta.url).href

export function 创建落地页页脚(): HTMLElement {
  let 页脚 = 创建元素('footer', {
    className: 'landing-footer',
    style: {
      width: '100%',
      maxWidth: '1240px',
      margin: '0 auto',
      padding: '24px var(--落地-页边) 36px',
      borderTop: '1px solid var(--落地-线条)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '10px 24px',
      color: 'var(--落地-次要文字)',
      fontSize: '14px',
      boxSizing: 'border-box',
    },
    children: 创建元素('span', { textContent: '© 2026 科达雅软件工作室 · Say As' }),
  })

  let 备案配置 = 查找域名备案配置(window.location.hostname)
  let 备案区 = 创建元素('div', {
    className: 'landing-records',
    style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 16px' },
  })
  备案区.append(
    创建元素('a', {
      href: 'https://beian.miit.gov.cn/',
      target: '_blank',
      rel: 'noreferrer',
      textContent: 备案配置.ICP备案编号,
    }),
  )
  if (备案配置.公安备案 !== null) {
    备案区.append(
      创建元素('a', {
        className: 'landing-police',
        href: 备案配置.公安备案.链接,
        target: '_blank',
        rel: 'noreferrer',
        style: { display: 'inline-flex', alignItems: 'center', gap: '5px' },
        children: [
          创建元素('img', { src: 公安备案图标, alt: '', style: { width: '14px', height: '14px', display: 'block' } }),
          创建元素('span', { textContent: 备案配置.公安备案.编号 }),
        ],
      }),
    )
  }
  页脚.append(备案区)

  return 页脚
}
