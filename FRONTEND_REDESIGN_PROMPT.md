# Frontend-Only Redesign Prompt

FRONTEND-ONLY REDESIGN — DO NOT MODIFY ANY LOGIC.

## Constraints & Scope

- Strictly UI, styling, layout, typography, asset integration, and entrance animations only.
- Do NOT touch any game logic, state management, API calls, WebSockets, auth flows, routing, room-joining/creation handlers, move validation, timers, or database/backend code. Keep all existing props, IDs, test hooks, data-attributes, and event handlers intact.

## Visual Direction ("YOU VS THE WORLD CHESS")

- Palette: Pure/near-black backgrounds (#050506 / #0B0B0D), crisp white primary text and primary CTAs (#FFFFFF with #050506 text), muted cool-gray secondary text, and deliberate crimson/red accents (#DC2626 / #EF4444) across borders, active indicators, hover glows, focus rings, "WORLD'S TURN" badges, and subtle dividers.
- Keep existing header controls (Customize, New Game, Log In / Join), hero actions (Challenge the World, Create Username, Log In, room code input + Join Game), feature cards ("No Clocks, No Simultaneous Lobby", "Open to the Entire World", "Instant Return & Email Alerts"), and the Active World Rooms section (with Refresh and room rows), just restyled cohesively.

## Hero Intro Video & Left-Side Reveal

- On initial load of the hero section, play a full-bleed background video (/assets/chess-clash.mp4, muted, playsInline, preload="auto") with a dark vignette and subtle red edge tint so contrast stays high.
- Keep the hero headline, subtitle, CTA buttons, and room-code join bar hidden/off-canvas until the video finishes (or hits a fallback timeout, e.g., ~7-8s, and respect prefers-reduced-motion by skipping straight to the final state).
- Also include a small, unobtrusive "Skip Intro" control in the corner in case a user wants immediate access.
- Once the video ends, smoothly animate the writing and buttons popping/sliding in from the left (staggered transform + opacity transition, GPU-composited) while the final frame of the video remains softly visible as the hero backdrop (and replace/dock the old 3D preview card cleanly without breaking any existing component mounts).

## Polish Details

- Sharp editorial display typography paired with clean UI sans/mono for room codes and timestamps.
- Red accent touches on active table rows, button hover borders, focus states, and section markers—never muddy or neon-cluttered.
- Verify responsive behavior at desktop and mobile widths with no layout shift after the intro finishes.
