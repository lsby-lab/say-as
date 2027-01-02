import { 写作演化记录Schema, type 写作演化记录 } from '../../model/writing/runtime/writing-evolve-record'
import { 拍平演化数组为正文 } from '../../model/writing/runtime/writing-evolve-runner'
import type { 写作版本历史, 稿件版本 } from '../../model/writing/task/writing-task-contract'

export function 读取稿件版本历史(存档: string | null): 写作版本历史 | undefined {
  if (存档 === null) return undefined
  let 已解析 = 写作演化记录Schema.safeParse(JSON.parse(存档))
  return 已解析.success ? 构造稿件版本历史(已解析.data) : undefined
}

export function 构造稿件版本历史(记录: 写作演化记录, 待评审稿: 稿件版本 | null = null): 写作版本历史 | undefined {
  if (记录.initialItems === null) return undefined
  let 最优轮次 = 0
  let 最优分数 = 记录.initialScore ?? 0
  let 初稿: 稿件版本 = {
    round: 0,
    text: 拍平演化数组为正文(记录.initialItems),
    operation: null,
    review:
      记录.initialScore !== null && 记录.initialFeedback !== null
        ? { score: 记录.initialScore, feedback: 记录.initialFeedback }
        : null,
    decision: null,
  }
  let 演化稿 = 记录.steps.map((步): 稿件版本 => {
    if (步.score > 最优分数) {
      最优分数 = 步.score
      最优轮次 = 步.step
    }
    return {
      round: 步.step,
      text: 拍平演化数组为正文(步.items),
      operation: { mode: 步.mode, theory: 步.theoryHint, instruction: 步.instruction },
      review: { score: 步.score, feedback: 步.feedback },
      decision: 步.action,
    }
  })
  return {
    targetScore: 记录.targetScore,
    bestRound: 最优轮次,
    drafts: [初稿, ...演化稿, ...(待评审稿 === null ? [] : [待评审稿])],
  }
}
