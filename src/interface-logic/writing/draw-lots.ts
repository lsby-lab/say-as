/** 在零到数量减一之间等机会地取一个整数。 */
export function 随机抽签(数量: number): number {
  if (Number.isInteger(数量) === false || 数量 < 1) throw new Error('没有可以抽的东西')
  // 尾部凑不满一整轮的数会让前面几项多出机会，抽到就重来
  let 上限 = Math.floor(2 ** 32 / 数量) * 数量
  for (;;) {
    let 值 = globalThis.crypto.getRandomValues(new Uint32Array(1))[0]
    if (值 !== undefined && 值 < 上限) return 值 % 数量
  }
}
