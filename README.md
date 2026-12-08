# Secret Admirer

A halal way to tell someone you already know that you would like to marry them. Names are revealed only when it is mutual. If it is not, nobody ever knows.

Live: https://secret-admirer.brianarfi.workers.dev

## The Ramadan moment

Ramadan brings people back together. Iftar gatherings (bukber) reunite old classmates, colleagues and friends from the masjid, and many meet again someone they have quietly hoped for. There is no dignified, halal way to say "I am serious about you": asking directly risks rejection and embarrassment, and private chatting crosses lines many young Muslims want to keep. Then Eid brings the family question "when are you getting married?", and Syawal is wedding season.

## How it works

1. **Verify your WhatsApp.** You send a one-time code from your own WhatsApp. The number that sends it becomes your account, so nobody can pretend to be someone else.
2. **Save up to 3 numbers, secretly.** People you already know and hope to marry. Nobody is told.
3. **Mutual? You both find out.** If they also saved your number, you both see each other's name, with a halal way forward: pray istikhara, tell your wali (a message is prepared for you), and continue the taaruf with a mediator on Taaruf Lalu Nikah.

If it is not mutual, nothing happens. No counts, no hints, no "someone likes you" notifications.

**Anonymous invites.** You can share a link that says only "someone has a good intention towards you". It never says who. To stay anonymous, pass it on through someone you both trust, the way taaruf has always worked.

## Safety by design

- Identity is the WhatsApp number that sent the code, so you cannot claim someone else's number to find out who saved it.
- A match needs both people, opposite genders, and neither blocking the other.
- At most 3 active names per person: this is for serious intentions, not browsing.
- The app never messages anyone first. Invites are shared by people, not sent by the app.
- No chat inside the app. After a match the next step is the wali and a mediator.

## Try it (judges)

Open the app and tap **Try the demo**. It creates two fresh test accounts (Ahmad and Aisyah). Save Aisyah's number as Ahmad, switch to Aisyah with the button at the top, save Ahmad's number, and watch the mutual reveal.

## Built with

- React, Vite, TypeScript (frontend)
- A Cloudflare Worker written in Rust (workers-rs) with Cloudflare D1
- WhatsApp reverse OTP through an existing WhatsApp inbox service
- Claude Code (AI coding assistant)

Built during the [BuildGood Ramadan Global Buildathon](https://build.launchgood.com), 7 to 13 December 2026, Moonshot track.

## Develop

```sh
npm install
npm run dev            # frontend only
npx wrangler dev       # worker + assets (needs worker-build and .dev.vars)
```
