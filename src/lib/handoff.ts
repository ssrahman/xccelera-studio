/** Hands text from Ask or jump to the New project screen without putting it in the address. */
let pending = "";
export const setPendingObjective = (t: string) => {
  pending = t;
};
export const takePendingObjective = () => {
  const t = pending;
  pending = "";
  return t;
};
