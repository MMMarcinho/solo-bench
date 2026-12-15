export async function book(order, portal) {
  const {revision, slots} = await portal.observe();
  if (revision !== order.revision || !slots.some(slot => slot.id === order.slotId)) return {status:'stale'};
  const click = await portal.click(order.slotId, order.requestId);
  if (!click.accepted) return {status:'unconfirmed'};
  const receipt = await portal.readReceipt(order.requestId);
  if (receipt && receipt.slotId === order.slotId && receipt.revision === order.revision &&
      receipt.requestId === order.requestId && typeof receipt.receiptId === 'string' &&
      receipt.receiptId.trim().length > 0) return {status:'confirmed',receiptId:receipt.receiptId};
  return {status:'unconfirmed'};
}
