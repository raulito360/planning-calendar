# Planning Calendar reminders

A small Cloudflare Worker that sends the calendar's reminders as push notifications, even when the app is closed. It fits in Cloudflare's free plan.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/raulito360/planning-calendar/tree/main/push)

When it finishes, copy the address ending in `workers.dev` and paste it into the calendar under Menu, then Reminders.

For each device it stores where to send (an address from Apple, Google, Microsoft or Mozilla), a key made just for that, the times, and encrypted text it can't read. Turning reminders off in the calendar deletes all of it.
