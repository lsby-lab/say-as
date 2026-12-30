import type { 维度资料 } from '../dimension/dimension'
import { 内容与细节维度 } from './content'
import { 对话与视角维度 } from './dialogue'
import { 切入点维度 } from './leading'
import { 结构与衔接维度 } from './structure'
import { 语气与用词维度 } from './tone'

export let 全部维度: readonly 维度资料[] = [切入点维度, 结构与衔接维度, 语气与用词维度, 内容与细节维度, 对话与视角维度]
