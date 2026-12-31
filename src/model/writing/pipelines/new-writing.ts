import { 生成命题节点 } from '../pipeline-nodes/index'
import type { 流水线 } from '../pipeline/pipeline'

export let 新写流水线: 流水线 = { 名称: '新写', 需要维度: false, 节点列表: [生成命题节点] }
