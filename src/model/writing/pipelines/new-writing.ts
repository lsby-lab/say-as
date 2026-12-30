import { 写正文节点, 定切入节点, 定安排节点 } from '../pipeline-nodes/index'
import type { 流水线 } from '../pipeline/pipeline'

export let 新写流水线: 流水线 = { 名称: '新写', 需要维度: true, 节点列表: [定切入节点, 定安排节点, 写正文节点] }
