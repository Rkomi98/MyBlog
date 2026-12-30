---
target: romanzo/
total_score: 22
max_score: 32
na_heuristics: 9,10
p0_count: 0
p1_count: 3
target_identity: "file:/Users/mirkocalcaterra/Documents/GitHub/MyBlog/romanzo/index.html"
target_fingerprint: "sha256:91a4a6469e71bf6ac139e852f007c5f77e43cd16cfd2fb284b3420c4770d1887"
target_path: /Users/mirkocalcaterra/Documents/GitHub/MyBlog/romanzo/index.html
timestamp: 2026-12-30T09-37-31Z
slug: romanzo-index-html
---
# Critique: romanzo/ (lettore del romanzo), 2026-12-30
Method: dual-agent. Score 22/32 (heuristics 9, 10 n/a). Assessed before the English version was added.

## Priority issues
- [P1] Text sized in cqw: 7.3px on landscape phones, 8.5px running heads on portrait (lettore.css:142, 364, 494).
- [P1] Excerpt ends in a dead end: no "end of excerpt", no next step.
- [P1] Cut off from the site: no logo, sections, theme, favicon or analytics. (Italian-only: fixed.)
- [P2] Mobile drops the Lecce photograph (lettore.js, arrange()).
- [P2] Focus lost after opening, no h1, no resume on reload.

## Minor
Touch targets under 44px (Blog, Indice, Aa, quiz answers); ~1.6MB first view (unsubsetted TTF, large webp); straight apostrophe in "Anch'io"; "Aa" is unclear.

## Detector
CLI: 0 findings. Overlay: 1 repeating-stripes finding, false positive (page edges).
