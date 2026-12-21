export const min = (t: string) => {
  const [a, b] = t.split(":").map(Number);
  return a * 60 + b;
};

const KIND = ["move", "stay", "checkpoint", "day", "task"];

// 種別のタグ (KIND のうち最初のもの)。
export const kindOf = (tags: string[]): string | undefined => tags.find((x) => KIND.includes(x));
