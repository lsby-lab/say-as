import type { 流水线 } from '../pipeline/pipeline'
import { 新写流水线 } from './new-writing'
import { 修改流水线 } from './revise-writing'

export let 全部流水线: readonly 流水线[] = [新写流水线, 修改流水线]

export function 按名称取流水线(名称: 流水线['名称']): 流水线 {
  switch (名称) {
    case '新写':
      return 新写流水线
    case '修改':
      return 修改流水线
  }
}

export { 修改流水线, 新写流水线 }
