export class Buffer {
  public static byteLength(输入: string | ArrayBufferView | ArrayBuffer): number {
    if (typeof 输入 === 'string') {
      return new TextEncoder().encode(输入).byteLength
    }
    if (ArrayBuffer.isView(输入)) {
      return 输入.byteLength
    }
    if (输入 instanceof ArrayBuffer) {
      return 输入.byteLength
    }
    throw new Error('[纯前端模式错误] Buffer.byteLength 仅支持 string、ArrayBufferView 或 ArrayBuffer')
  }

  public static isBuffer(值: unknown): 值 is Uint8Array {
    return 值 instanceof Uint8Array
  }

  public static concat(列表: readonly Uint8Array[], 总长度?: number): Uint8Array {
    let 目标长度 = 总长度 ?? 列表.reduce((累计, 当前) => 累计 + 当前.byteLength, 0)
    let 结果 = new Uint8Array(目标长度)
    let 偏移 = 0
    for (let 项 of 列表) {
      if (偏移 >= 目标长度) break
      let 可写长度 = Math.min(项.byteLength, 目标长度 - 偏移)
      结果.set(项.subarray(0, 可写长度), 偏移)
      偏移 += 可写长度
    }
    return 结果
  }

  public static alloc(长度: number, 填充值: number = 0): Uint8Array {
    let 结果 = new Uint8Array(Math.max(0, 长度))
    if (填充值 !== 0) {
      结果.fill(填充值)
    }
    return 结果
  }

  public static from(输入: string | ArrayBuffer | ArrayBufferView | readonly number[], 编码?: string): Uint8Array {
    if (typeof 输入 === 'string') {
      if (编码 !== undefined && 编码 !== 'utf8' && 编码 !== 'utf-8') {
        throw new Error(`[纯前端模式错误] Buffer.from 暂不支持编码: ${编码}`)
      }
      return new TextEncoder().encode(输入)
    }
    if (输入 instanceof ArrayBuffer) {
      return new Uint8Array(输入)
    }
    if (ArrayBuffer.isView(输入)) {
      return new Uint8Array(输入.buffer, 输入.byteOffset, 输入.byteLength)
    }
    return new Uint8Array(输入)
  }
}

export default { Buffer }
