export function 引用需求(需求: string): string {
  return ['这是用户的要求：', '', '<用户的要求>', 需求, '</用户的要求>', '', ''].join('\n')
}
