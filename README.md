# Secret Admirer

**Save their number in secret. If they save yours, you meet.** A halal way to tell someone you already know that you would like to marry them. If it is mutual, the two of you meet in a taaruf room guided by a moderator. If it is not, they are never told.

![Animated tour of the app on a phone. The landing page says "Save their number in secret. If they save yours, you meet." The next screen lists three steps: verify your number, save up to 3 names, and a taaruf room opens if it is mutual. The last screen shows an example room where Akhwat, Moderator and Ikhwan exchange their first messages.](docs/tour.gif)

**Try it:** https://secretadmirer.brianarfi.com (installable as an app)
**Judges:** https://secretadmirer.brianarfi.com/judges

## Sound familiar?

- You met them again at iftar, a reunion or a friend's wedding, and you have been thinking about it since.
- You are serious, but asking directly risks rejection and an awkward friendship.
- You could start chatting privately, and that is exactly the line you want to keep.

## How it works

![Animated diagram in four steps. 1, verify: send one code from your WhatsApp, and that number is your account. 2, save up to 3 numbers of people you already know; they are not told. 3, highlighted, if both saved each other a room opens, only after a moderator joins, and you appear as Ikhwan and Akhwat. 4, agree on the adab: no contact outside the room, and the moderator reads everything. Below: not mutual means no message, no hint and no notification to the other person.](docs/how-it-works.gif)

1. **Verify your WhatsApp.** You send a one-time code from your own WhatsApp. The number that sends it becomes your account, so nobody can pretend to be someone else.
2. **Save up to 3 numbers, secretly.** People you already know and hope to marry. Nobody is told.
3. **Mutual? A taaruf room opens.** The app never says which of your saved names it was: knowing who tends to lead to private chatting outside, which is exactly the khalwat this is meant to avoid. Instead a room is prepared inside the app. Inside it you appear only as "Ikhwan" and "Akhwat". Nothing can be written until a moderator has joined, and both of you first agree on the adab: taaruf towards marriage, no contact outside the room, no flirting, the moderator reads everything and may warn or close the room.

If it is not mutual, nothing happens to the other person: no message, no hint, no notification.

**How many, never who.** After verifying, you see how many people saved your number. You never see who. If one of them is someone you hoped for, the only way to find out is to save their number too.

**WhatsApp Status card.** One tap makes an image for your Status: "Has someone quietly saved your number?" It names nobody, so posting it tells no one who it is for, and everyone who sees it can check their own number.

**Anonymous invites.** You can share a link that says only "someone has a good intention towards you". It never says who. To stay anonymous, pass it on through someone you both trust, the way taaruf has always worked.

**If you save only one number,** you can guess who it is when a room opens. The app says so under the save form. Save two or three names and it stays ambiguous.

## The Ramadan moment

Ramadan brings people back together. Iftar gatherings (bukber) reunite old classmates, colleagues and friends from the masjid, and many meet again someone they have quietly hoped for. There is no dignified, halal way to say "I am serious about you": asking directly risks rejection and embarrassment, and private chatting crosses lines many young Muslims want to keep. Then Eid brings the family question "when are you getting married?", and Syawal is wedding season.

## Why this is different from a matchmaking app

Matchmaking apps (including our own Taaruf Lalu Nikah) introduce strangers through profiles. Secret Admirer is for two people who already know each other. The hard part is not finding someone; it is saying it safely. So the design is about what is NOT revealed, and about putting a moderator in the room from the first message.

## Safety by design

- Identity is the WhatsApp number that sent the code, so you cannot claim someone else's number to find out who saved it.
- Nothing in the app reveals which saved number matched: the list, the counter, removing a name and the invite link all behave the same before and after a match. A room only appears once a moderator has joined it.
- In the room the two people are anonymous to each other's account ("Ikhwan", "Akhwat"); only the moderator sees names and numbers.
- The moderator can warn, hide a message, or close the room.
- A match needs opposite genders and neither person blocking the other. At most 3 active names per person.
- The app never messages anyone first.

## Try it (judges)

The public app has no demo accounts: signing in needs a real WhatsApp number. For judges there is a sandbox at `/judges` (not linked from the landing page). Tap **Start the sandbox**. It creates three fresh test accounts: Ahmad, Aisyah and a Moderator, with a switcher at the top and a guide on screen. Save Aisyah's number as Ahmad, switch to Aisyah and save Ahmad's number (notice that nothing reveals the match), then switch to Moderator, open the room from the moderator console, and switch back to Ahmad or Aisyah to agree on the adab and talk.

## Who built it

The team behind [Taaruf Lalu Nikah](https://taaruflalunikah.id), a taaruf platform since 2017. Its numbers (couples married, taaruf sessions, members) are shown live on the [landing page](https://secretadmirer.brianarfi.com).

## Built with

- React, Vite, TypeScript (frontend)
- A Cloudflare Worker written in Rust (workers-rs) with Cloudflare D1
- WhatsApp reverse OTP through an existing WhatsApp inbox service
- Installable web app (manifest and service worker), Status card drawn on a canvas and shared with the Web Share API
- Claude Code (AI coding assistant)

Built during the [BuildGood Ramadan Global Buildathon](https://build.launchgood.com), 7 to 13 December 2026, Moonshot track. Daily progress: [BUILD_LOG.md](BUILD_LOG.md).

## Develop

```sh
npm install
npm run dev            # frontend only
npx wrangler dev       # worker + assets (needs worker-build and .dev.vars)
```
