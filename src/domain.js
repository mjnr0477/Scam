export function isValidMinorAmount(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 100000000000;
}

export function calculateBalances(entries, participantId) {
  const balances = {};
  for (const entry of entries) {
    if (entry.status !== "confirmed") continue;
    const direction = entry.created_by === participantId ? -1 : 1;
    const kindSign = entry.kind === "iou" ? 1 : -1;
    balances[entry.currency] = (balances[entry.currency] || 0) + direction * kindSign * entry.amount_minor;
  }
  return balances;
}
