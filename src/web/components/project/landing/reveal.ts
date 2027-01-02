/** 元素滚入视口时依次浮现。返回清理函数。 */
export function 滚入显现(元素列表: HTMLElement[]): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return (): void => {}

  let 观察器 = new IntersectionObserver(
    (记录列表): void => {
      记录列表
        .filter((记录) => 记录.isIntersecting)
        .forEach((记录, 序号) => {
          let 元素 = 记录.target
          if (元素 instanceof HTMLElement === false) return
          观察器.unobserve(元素)
          元素.style.opacity = ''
          元素.animate(
            [
              { opacity: 0, translate: '0 36px' },
              { opacity: 1, translate: '0 0' },
            ],
            { duration: 650, delay: 序号 * 110, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
          )
        })
    },
    { rootMargin: '0px 0px -8% 0px' },
  )

  for (let 元素 of 元素列表) {
    元素.style.opacity = '0'
    观察器.observe(元素)
  }
  return (): void => 观察器.disconnect()
}
