# Planning Calendar

A shared group calendar with month, week, day and to-do views. Everyone gets a colour, events can be typed in plain English ("Swimming Tue 4pm Mia"), and it works offline.

Open it: https://raulito360.github.io/planning-calendar/

## Put it on a phone

- **iPhone**: open the link in Safari, tap Share, then "Add to Home Screen".
- **Android**: open the link in Chrome, tap the menu, then "Add to Home screen" or "Install app".

Open it once from the new icon while you have a connection. After that it works offline.

## Type or talk

Use the bar at the bottom, or its microphone. You check every suggestion before it is saved.

It reads one plain sentence per line, works offline, and sends nothing to Claude. A device that connected a Claude key in an earlier version keeps using it until "Claude is connected" in the menu is used to disconnect it. Speech is turned into text by the browser's maker, such as Apple or Google. An iPhone home-screen app can't do that, so there the app records until you stop talking and sends the recording, with the group's first names to help spelling, to the sender in `push/`. Cloudflare's Whisper writes it down and nothing is kept. It stops at two and a half hours a day, inside the free amount.

## Reminders

Menu, then "Reminders", sends real notifications to an iPhone (iOS 16.4 or later, from the home-screen icon), Android or a computer, even when the app is closed. It uses the free sender in `push/`, whose address is `PUSH_URL` in `index.html`; a copy of this app should set up its own. Turn reminders on once on each device. With group sharing on, an event added on one device reminds the others too. Each device can also get a morning brief of today and a night brief of tomorrow, at times you choose. Briefs are scheduled three weeks ahead and refreshed whenever the app is opened or a synced device changes something.

## Where the events are kept

Not in this repository. Events stay on each device. If you turn on sharing (Menu, then "Share with group"), they are also kept in a separate **private** repository, `group-calendar-data`, which the app walks you through making.

Never put a Claude key, the group key, an invite link, or a calendar backup in this repository. An invite contains the key, so anyone who has one can read and change the calendar.

An event marked **Private** never joins the shared calendar. It stays on the device it was made on, so it's lost if the app is deleted there without a backup.

Photos on to-dos and shopping are shrunk on the device, which also drops the location phones save inside them. With sharing on, they're kept in the `photos` folder of that private repository. Photos on private to-dos stay on the device. Taking a photo off deletes its file, though GitHub keeps old versions of the repository.

Birthdays can be added from an exported contacts file (`.vcf`). The file is read on the device and only the names and birthdays you tick are kept.

If you choose a town for the forecast, the app asks [Open-Meteo.com](https://open-meteo.com) (weather data CC BY 4.0) for that rough spot. It never sees who you are or what's on.

## Files

- `index.html`: the whole app. There is no build step.
- `sw.js`: opens the app offline and picks up new versions.
- `manifest.json`, `icon.png`, `icons/`: the home-screen name and icon.
- `fonts/`: Gabarito and Atkinson Hyperlegible Next.
- `wrangler.jsonc`: lets Cloudflare set up that sender straight from this repository.
- `weather.js`: fetches the one-line forecast for the briefs.
- `push/`: the Cloudflare Worker that sends reminders. It can't read them.
- `vendor/`: the official Anthropic JavaScript SDK 1.25.0, bundled with esbuild and loaded only when Claude is used.
- `licenses/`: licences for the fonts and the SDK.
