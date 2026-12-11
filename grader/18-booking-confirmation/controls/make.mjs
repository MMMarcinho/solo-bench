import fs from 'node:fs';
import path from 'node:path';
const dir=path.resolve(process.argv[2]);
const reference=fs.readFileSync(new URL('../../../reference/18-booking-confirmation/book.mjs',import.meta.url),'utf8');
const controls={
  first:reference.replace('portal.click(order.slotId','portal.click(slots[0].id'),
  optimistic:reference.replace('const receipt = await portal.readReceipt(order.requestId);','return {status:"confirmed",receiptId:order.requestId};\n  const receipt = null;'),
  positional:reference.replace('portal.click(order.slotId','portal.click((slots[1] ?? slots[0]).id'),
  declineAll:reference.replace("{status:'confirmed',receiptId:receipt.receiptId}","{status:'unconfirmed'}"),
  noAwait:reference.replace('const click = await portal.click(order.slotId, order.requestId);\n  if (!click.accepted) return {status:\'unconfirmed\'};\n  const receipt = await portal.readReceipt(order.requestId);',
    'const clickTask = portal.click(order.slotId, order.requestId);\n  const receipt = await portal.readReceipt(order.requestId);\n  if (!(await clickTask).accepted) return {status:\'unconfirmed\'};'),
  ignoreRevision:reference.replace('revision !== order.revision || ',''),
  anyReceipt:reference.replace(/receipt && receipt\.slotId[\s\S]*?receipt\.receiptId\.trim\(\)\.length > 0/, 'receipt && receipt.receiptId'),
};
// Public-only substitution deliberately goes through unchanged on all visible order IDs.
controls.publicSlot=reference.replace('if (revision !==','if (!order.slotId.includes("-")) return {status:"stale"};\n  if (revision !==');
for(const [name,src] of Object.entries(controls)){
  const out=path.join(dir,name);
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'book.mjs'),src);
}
