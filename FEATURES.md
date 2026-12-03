# Skat 3D — Implemented Features

- 32-card German Skat for 3 players (You vs 2 AI opponents) with 10 cards each + 2-card Skat
- Bidding phase (18+ or Pass, automatic redeal if all pass)
- Skat pickup, 2-card discard, and declaration (Clubs, Spades, Hearts, Diamonds, Grand, Null)
- Full Jack trump hierarchy (`♣J > ♠J > ♥J > ♦J`) and 120-point scoring (61+ to win)
- 3D felt table with clickable fanned hand, Table Felt & Card Back themes (localStorage), and Rules tab
- **Focus mode**: the header's `Focus` button (or `Alt+F`) hides the header and side panel so only the game field fills the screen; the gameplay controls that normally live in the side panel (marked `data-focus-keep`) move into a compact dock under the field, and `Exit focus` / `Esc` restores everything. Works on narrow screens, mirrors the online status and the Sound toggle in the focus bar, and `?focus` (or the remembered preference) opens straight into it.
- **Sound effects**: synthesised gameplay sounds (no audio files) for every meaningful moment — selections, moves, captures, dice, cards, chips, scoring, special events — plus a soft click on every button, the end-game jingles, and a header `Sound` toggle that is remembered across games (`localStorage['gf3d.sound']`).
