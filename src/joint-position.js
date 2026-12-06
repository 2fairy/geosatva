export const lateral = c => c.nodes.filter(n => n.parent && n.dir !== 'top');

// Signed mean travel from touching. Keep individual adjustments intact.
export function spacing(c) {
  const sides = lateral(c);
  return -sides.reduce((sum,n) => sum + (n.depth ?? 0), 0) / (sides.length || 1) || 0;
}
export function setSpacing(c, target) {
  const delta = spacing(c) - target;
  for (const n of lateral(c)) n.depth = +(delta + (n.depth ?? 0)).toFixed(9);
}

export function preservesJoints(before, after) {
  if (!after?.strictPanels || !Array.isArray(after.joints)) return false;
  if (before.strictPanels?.complete && !after.strictPanels.complete) return false;
  const closed = j => !j.incomplete && j.kind !== 'open';
  return before.joints.filter(closed).every(old => after.joints.some(j =>
    closed(j) && ((j.a === old.a && j.b === old.b) || (j.b === old.a && j.a === old.b))));
}
