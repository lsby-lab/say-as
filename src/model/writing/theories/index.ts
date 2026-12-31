import type { 理论资料 } from '../theory/theory'
import { 评价系统 } from './appraisal'
import { 语篇衔接理论 } from './cohesion-theory'
import { 共同基础 } from './common-ground'
import { 概念隐喻 } from './conceptual-metaphor'
import { 冰山理论 } from './iceberg'
import { 信息结构理论 } from './information-structure'
import { 叙事定景 } from './narrative-orientation'
import { 叙事时间视角 } from './narrative-time'
import { 圆周句与松散句 } from './periodic-sentence'
import { 礼貌策略 } from './politeness'
import { 语域理论 } from './register-theory'
import { 修辞结构理论 } from './rhetorical-structure'
import { 讲述人口吻 } from './skaz-voice'
import { 言语行为 } from './speech-act'
import { 言语呈现尺度 } from './speech-presentation'
import { 主位推进模式 } from './thematic-progression'
import { 话轮转换 } from './turn-taking'

export let 全部理论: readonly 理论资料[] = [
  冰山理论,
  评价系统,
  信息结构理论,
  叙事时间视角,
  修辞结构理论,
  概念隐喻,
  话轮转换,
  言语行为,
  礼貌策略,
  言语呈现尺度,
  语域理论,
  圆周句与松散句,
  讲述人口吻,
  共同基础,
  叙事定景,
  主位推进模式,
  语篇衔接理论,
]
