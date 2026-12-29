# Planning Calendar

A shared family calendar with month, week, day and to-do views. Everyone gets a colour, events can be typed in plain English ("Swimming Tue 4pm Mia"), and it works offline.

Address once GitHub Pages is on: https://raulito360.github.io/planning-calendar/

## Put it on a phone

- **iPhone**: open the link in Safari, tap Share, then "Add to Home Screen".
- **Android**: open the link in Chrome, tap the menu, then "Add to Home screen" or "Install app".

Open it once from the new icon while you have a connection. After that it works offline.

## Where the events are kept

Not in this repository. Events stay on each device. If you turn on sharing (Menu, then "Share with family"), they are also kept in a separate **private** repository, `family-calendar-data`, which the app walks you through making.

Never put the family key, an invite link, or a calendar backup in this repository. An invite contains the key, so anyone who has one can read and change the calendar.

## Files

- `index.html`: the whole app, with its fonts built in. There is no build step.
- `sw.js`: opens the app offline and picks up new versions.
- `manifest.json`, `icon.png`, `icons/`: the home-screen name and icon.
- `licenses/`: the SIL Open Font License for Gabarito and Atkinson Hyperlegible Next.
