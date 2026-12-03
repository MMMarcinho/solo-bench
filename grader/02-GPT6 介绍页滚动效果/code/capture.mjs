// Keep the scroll-driven state live during evidence capture. Older Playwright
// versions can stop native scroll/view timelines when animations are disabled.
export function captureMotion(page, options = {}) {
  return page.screenshot({...options, animations: 'allow'});
}
