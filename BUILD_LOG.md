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

## Day 4, Thursday 10 December

**Real launch, without demo accounts** ([afe6c54](https://github.com/BrianArfi/secret-admirer/commit/afe6c54)). The public app no longer has a "Try the demo" button, because everyone who opens it should be a real person trying it for real. Judges get their own sandbox at `/judges`, with test accounts that can only match each other. Also new: the landing page reads Taaruf Lalu Nikah's numbers live, the app installs as a PWA, after verifying you see how many people saved your number but never who, and a WhatsApp Status card lets you say you are on Secret Admirer without naming anyone. The Worker also adds a random delay when you save a name, so response time can never give a match away.

**Own domain** ([d71490e](https://github.com/BrianArfi/secret-admirer/commit/d71490e), [33db7ae](https://github.com/BrianArfi/secret-admirer/commit/33db7ae)). The app now lives at https://secretadmirer.brianarfi.com. The brianarfi.com zone sits in a different Cloudflare account from the app, and Cloudflare attaches a custom domain only to a Worker in the same account. So a small Rust edge Worker in that account forwards every request to the app, with the visitor's IP behind a shared secret, which keeps rate limits per visitor instead of per edge. The old workers.dev address now sends people to the domain.

**The first real sign-in failed, and it was mine.** Until today every sign-in had been a test. The first real one, from my own WhatsApp number, never arrived. The courier that reads codes sent to the official number ignores messages from our own numbers, a guard that stops two of our numbers from replying to each other forever, and my personal number is one of them. So I could not sign in to my own app. The fix lets through only a message that is exactly one Secret Admirer code, and the courier still never replies to our own numbers. The second attempt went through end to end, and my account is now the first moderator.

**Demo video and submission.** Recorded the demo again on the real domain, 2 minutes 4 seconds, and put it on YouTube as an unlisted video for the judges. Then submitted the build in the portal, Thursday evening Jakarta time. The portal keeps a submission editable until the deadline, so fixes can still go in.

**What I learned.**

- A test account proves the code works, not that a real person can get in. The first real sign-in found a gap in a part of the system this repository does not even contain.

**Next.** Turn on the alert that tells the moderator when a new taaruf room opens, and watch the first real sign-ins.

## Day 5, Friday 11 December

This entry starts with Thursday night, after the day 4 entry was written.

**The one-name gap, answered with honesty** ([ed7188c](https://github.com/BrianArfi/secret-admirer/commit/ed7188c)). The open question from day 3: with only one saved name, a new room tells you who it is. I chose not to force people to save a second name. The app now says it plainly, under the save form and in the FAQ.

**The moderator now gets a WhatsApp alert** ([ad53a1a](https://github.com/BrianArfi/secret-admirer/commit/ad53a1a)). A room stays invisible to the two people until a moderator joins, so a moderator who does not know about it leaves them waiting. I had planned a Telegram alert, then dropped it for WhatsApp, which the app already uses for sign-in. One message per room, and judge sandbox accounts never trigger it. The test message arrived; the full path from a real match to the alert has not run yet.

**Moderator only** ([1daac51](https://github.com/BrianArfi/secret-admirer/commit/1daac51)). The screens promised a moderator and a mentor. There is no mentor, and I decided the room does not need one. Every screen now says moderator.

**What I learned.**

- A promise on the screen needs a person behind it. If nobody holds the role, take the role off the screen.
