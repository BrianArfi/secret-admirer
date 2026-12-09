# Build log

One entry per day of the BuildGood Ramadan Global Buildathon (7 to 13 December 2026): what was built, what changed, and what I learned. Times are Jakarta time (WIB, UTC+7). The commit history is the record; this file explains the why behind it.

## Day 1, Monday 7 December

The buildathon opened. Nothing was committed on day 1, so the history of this repository starts on day 2.

## Day 2, Tuesday 8 December

**First idea, dropped the same day.** I started with a different build, Siap Syawal: a last-ten-nights companion for Muslims who want to get married ([repo](https://github.com/BrianArfi/siap-syawal), deployed at 14:01). It worked, but it did not give anyone a reason to download it. So I started again from an empty repository, with a moment people actually face during Ramadan: meeting again, at iftar gatherings, someone they have quietly hoped to marry.

**15:05, Secret Admirer v1** ([9aa33c3](https://github.com/BrianArfi/secret-admirer/commit/9aa33c3)). Save the WhatsApp number of someone you already know and hope to marry; a name is revealed only when both saved each other. Login is a WhatsApp reverse OTP: you send a code from your own WhatsApp, and the number that sends it becomes your account. At most 3 active names, blocks, anonymous invite links, and a demo button that creates fresh test accounts for judges. React frontend, a Rust Cloudflare Worker (workers-rs) and D1.

**15:31, the turning point: never reveal the match** ([75bb97f](https://github.com/BrianArfi/secret-admirer/commit/75bb97f)). Revealing who matched removes the fear of rejection, but it creates a new problem. Once two people know, the next step is usually private chatting outside the app, the khalwat this project is meant to avoid. So a mutual match now opens a taaruf room instead:

- The app never says which saved number matched. Every place that could leak it (the list, the counter, delete, invites) was closed.
- Inside the room the two people appear only as "Ikhwan" and "Akhwat". Only the moderator or mentor sees names and numbers.
- Nothing can be written until a guide joins and both people agree on the adab rules.
- A guide console to join, warn, hide a message or close the room, and a Moderator persona in the demo.

**Portal.** Build name, Moonshot track, and the first part of the submission draft (name, live link, repository).

**User research.** Sent three interview questions over WhatsApp to five members of Taaruf Lalu Nikah, an existing taaruf community, who had opted in to messages (2 ikhwan, 3 akhwat, aged 22 to 28). Their answers will shape "who it's for".

**What I learned.**

- Useful is not the same as wanted. A correct tool can still give nobody a reason to open it.
- In halal matchmaking the risky moment is not the "no", it is the "yes". When two people find out it is mutual, what they need is a safe room with a guide, not a name.

**Next.** Onboard a real moderator and mentor, read the interview answers, write "the Ramadan need" and "who it's for", and record the demo video (4 minutes at most).

## Day 3, Wednesday 9 December

**Submission notes.** Wrote how judges get in (no login, tap "Try the demo"), the Ramadan need and who it's for, and saved them in the portal draft. Six of the seven essentials are done; the demo video is the last one.

**Interviews.** Of the five members who got the three questions, two answered, two asked not to be messaged again, and one has not replied yet. Two "stop" replies out of five is a reminder that even a polite question about marriage is personal.

**Found while scripting the demo video.** Walking through the live flow step by step showed a gap in the promise "the app never says who": if you saved only one name and a taaruf room appears, you can work out who it is. With two or three saved names it stays ambiguous. The demo now saves two names so the point is shown honestly, and the one-name case is an open design question.

**What I learned.**

- Recording your own demo is a test. Reading the screens in order, as a stranger would, found a gap that clicking around did not.

**Next.** Storyboard approval, then record the real app flow with voice-over for the demo video (under 2 minutes).
