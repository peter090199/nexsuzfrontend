# NEXSUZ mobile design reference

Based only on `WEB-DESIGN-ANALYSIS.md`. One system for all 15 screens.

## Screen
- 390 x 844 pt (9:19.5), exported at 3x = 1170 x 2532 px PNG.
- Status bar 44, header 56, tab bar 56, home indicator 20. Page gutter 12, gap between cards 10 to 12.
- Touch targets 44 pt; small icon buttons sit in a 40 pt area.

## Kept from the web
- Logo, NEXSUZ wordmark, teal-to-blue gradient (login, logo tile).
- Colours, Verdana, Material Icons, card border / radius / shadow, button shapes, privacy tags, green filter pills, date tile, person cards.
- The web's own labels.

## Ionic-style adaptation
- `ion-header` look: white bar with back arrow, title and up to three icons. Home shows the logo instead of a back arrow.
- `ion-tab-bar` look: Dashboard, Home, Messaging, My Nexsuz, More, as on the web.
- `ion-segment` look for People / Jobs; `ion-list` rows for Connections, Messaging, Notifications and Settings.
- Fixed bottom action (`ion-footer` look) for Save changes and Apply Now.
- The default Ionic theme is not used.

## Tokens
Primary `#0A66C2`, dark `#004182`, accent `#70B5F9`, soft `#EAF3FC`, page `#F3F2EF`, card `#FFFFFF`, border `#E3E9F3`,
text `#1B2A4A`, muted `#6B7A99`, inactive `#8A97B0`, pill `#057642`, danger `#C62828`.
Radius: card 14, event and picture 14, input 8, pill 999. Shadow: `0 4px 18px rgba(0,65,130,.07)`.
Text: title 16/800, card title 16/500, name 14/700, body 13 to 14, small 11 to 12.

## Content rules
- People, companies and jobs in the mockups are made up. Portraits and pictures are illustrations. No real account data is used.
- Only features found in the web application are shown. Differences from the brief are listed in `../README.md`.
