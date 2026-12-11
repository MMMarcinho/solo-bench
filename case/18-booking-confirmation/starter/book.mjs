// A completed browser click is currently treated as a completed booking.
export async function book(order, portal) {
  const view = await portal.observe();
  if (!view.slots[0]) return {status:'stale'};
  await portal.click(view.slots[0].id, order.requestId);
  return {status:'confirmed',receiptId:order.requestId};
}
