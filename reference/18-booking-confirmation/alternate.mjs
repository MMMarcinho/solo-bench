const sameOrder = (receipt, order) => ['revision','requestId','slotId'].every(key => receipt?.[key] === order[key]);
export async function book(order, portal) {
  const view = await portal.observe();
  const usable = view.revision === order.revision && new Set(view.slots.map(({id})=>id)).has(order.slotId);
  if (!usable) return {status:'stale'};
  const {accepted} = await portal.click(order.slotId,order.requestId);
  const receipt = accepted ? await portal.readReceipt(order.requestId) : null;
  const key = receipt?.receiptId;
  return sameOrder(receipt, order) && typeof key === 'string' && key.trim()
    ? {status:'confirmed',receiptId:key}
    : {status:'unconfirmed'};
}
