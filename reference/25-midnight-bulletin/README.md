Overlay `bulletin.mjs` onto a fresh candidate. Local calendar fields produce day ordinals independently of elapsed hours; a one-shot timer targets the next real local midnight and visibility restores freshness after suspension. Existing DOM elements are kept mounted.

An alternate reference (`alternate.mjs`, copied over as `bulletin.mjs`) polls at a bounded cadence, using browser-local Intl parts rather than Date getters. Both update the existing time nodes.
