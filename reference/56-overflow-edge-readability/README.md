# References

Overlay either `edge.mjs` or `second.mjs` as `edge.mjs` in a fresh candidate directory. The first toggles two pointer-transparent overlays with scroll geometry; the second masks the scroller rather than painting overlays, using viewport-to-content rectangles. Both update when scroll or layout changes without replacing rows or moving the scroll position.
