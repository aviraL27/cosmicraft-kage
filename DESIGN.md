# DriftGuard design system
The landing page uses poster-scale editorial pacing, negative space, Lenis scroll and a spatial packet diagram. The workbench uses a tinted obsidian surface ladder, hairline divisions and restrained semantic accents covering at most ten percent of the product surface.

| Token | OKLCH |
|---|---|
| bg-canvas | oklch(12% 0.010 250) |
| bg-surface | oklch(15.5% 0.012 250) |
| bg-elevated | oklch(19% 0.014 250) |
| border-hairline | oklch(28% 0.014 250 / 0.55) |
| text-primary | oklch(95% 0.008 250) |
| text-secondary | oklch(72% 0.012 250) |
| text-muted | oklch(55% 0.012 250) |
| accent-signal | oklch(74% 0.16 155) |
| accent-drift | oklch(76% 0.16 70) |
| accent-rupture | oklch(66% 0.20 25) |
| accent-patch | oklch(72% 0.14 220) |

Use Space Grotesk display at 600–700 with -0.04em tracking, Geist body and Geist Mono for code, metrics and shortcuts with tabular numerals. Type scale: 0.75rem, 0.875rem, 1rem, 1.25rem, 2rem and fluid poster type from 3rem to 6.5rem. Corner radii: 4px controls, 12px instrument surfaces, pill for status only. Use dark canvas ink on saturated fills.

Flat panels, fine inset highlights and whitespace separate content. Avoid nested cards, floating icon tiles, generic purple-blue gradients, neon blobs and ad hoc tokens. All authored colors use semantic OKLCH tokens. Feedback uses 180ms cubic-bezier(0.2, 0, 0, 1), spring replay motion and reduced-motion alternatives. Landing scroll drives rail progress and perspective. Keep console navigation keyboard accessible.
