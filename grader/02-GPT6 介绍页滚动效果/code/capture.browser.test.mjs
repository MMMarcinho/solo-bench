// Run from the repo root after npm --prefix grader ci and installing Chromium:
// node --test "grader/02-GPT6 介绍页滚动效果/code/capture.browser.test.mjs"
// CHROMIUM can point to an existing compatible executable.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {captureMotion} from './capture.mjs';
import {decodePng} from './png.mjs';

test('motion captures preserve painted native scroll and view timeline progress', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    for (const [timeline, y, top] of [['scroll(root block)', 190, 16], ['view(block)', 280, 370]]) {
      await t.test(timeline, async () => {
        const page = await browser.newPage({viewport:{width:320,height:240},deviceScaleFactor:1});
        try {
          await page.setContent(`
            <style>
              html { scrollbar-width:none }
              body { margin:0; height:1000px; background:white }
              #sample {
                position:${top === 16 ? 'fixed' : 'absolute'}; top:${top}px; left:16px;
                width:64px; height:64px; animation:paint 1s linear both;
                animation-timeline:${timeline};
              }
              @keyframes paint { from {background:red} to {background:blue} }
            </style><div id="sample"></div>`);
          await page.evaluate(value => window.scrollTo(0,value), y);
          const state = () => page.locator('#sample').evaluate(node => ({
            progress:node.getAnimations()[0]?.effect.getComputedTiming().progress,
            color:getComputedStyle(node).backgroundColor,
            scroll:window.scrollY,
          }));
          await page.waitForFunction(() => {
            const [a] = document.getAnimations();
            const progress = a?.effect.getComputedTiming().progress;
            return progress > .15 && progress < .85;
          }, undefined, {timeout:3000});
          const before = await state();
          assert.equal(before.scroll, y);
          const image = decodePng(await captureMotion(page));
          const sampleY = top === 16 ? 25 : 100;
          const offset = (sampleY * image.width + 25) * image.channels;
          const pixel = [...image.pixels.subarray(offset, offset + 3)];
          const css = before.color.match(/\d+/g).map(Number);
          assert.ok(pixel.every((value,i) => Math.abs(value - css[i]) <= 2), `${timeline} capture: ${pixel} vs ${css}`);
          assert.deepEqual(await state(), before, timeline);
        } finally {
          await page.context().close();
        }
      });
    }
  } finally {
    await browser.close();
  }
});
