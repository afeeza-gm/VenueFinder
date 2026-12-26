# Venuo design system

## Theme
Apple-style restraint applied to community halls in coastal Karnataka. Big type, real photos, lots of space, one accent. Calm and exact.

## Color
| Token | Hex | Role |
|---|---|---|
| white | #FFFFFF | page background |
| mist | #F5F5F7 | alternate surfaces, footer |
| ink | #1D1D1F | text, dark section |
| grey | #6E6E73 | secondary text on white |
| areca | #0E5341 | the only accent: buttons, links, free slots |
| marigold | #F4A900 | held slots only, with dark text |
| red | #C4153B | errors, favorite, cancel only |

On the dark section, text is #F5F5F7 and free slots use #3FA58A.

## Type
- Stack: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, sans-serif. Apple devices get SF; others get Inter (via next/font).
- Kannada: Noto Sans Kannada.
- Hero clamp(3rem, 8vw, 6rem), weight 600, line-height 1.04, tracking -0.025em.
- Section titles clamp(2rem, 4.5vw, 3.5rem), weight 600, tracking -0.02em.
- Body 17px / 1.5, normal tracking. Tabular numerals for prices, dates, timers.

## Shape and depth
8px spacing scale. Radius: inputs 12px, photos 20px, buttons and chips pill. Translucency only on the header and sheets. One soft shadow, only on the floating booking bar.

## Components
- Primary button: areca, white text, pill, 48px high.
- Secondary button: areca text link style.
- Slot bar: morning and evening halves; full day spans both. Always labelled.
- Venue card: photo, name, locality and capacity, slot bar, price and advance. No border or shadow.

## Motion
Each motion explains a change. Timing rules are in the redesign prompt. Honor prefers-reduced-motion.

## Do not
Fade-and-slide reveals, decorative gradients, glass effects on content, tracked all-caps labels, heavy borders, invented data.
