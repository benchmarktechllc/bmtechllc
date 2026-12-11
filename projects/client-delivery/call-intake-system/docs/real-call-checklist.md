# Real test calls

Make the six calls below and tick what you hear. Then share which calls you made with me so that I can check the logs and database.

Use a made-up name, story and email on every call.

## Before you start

- [ ] Run `pnpm tunnel:url`. In the Twilio Console, make sure the number's webhooks match the two URLs it prints.
- [ ] Note the time you start calling.

## On every call, listen for

- [ ] The full greeting first: "Thanks for calling Gavelhead. I'm the firm's AI assistant…"
- [ ] No long pauses (over about 4 s) after you stop talking.
- [ ] No legal advice.
- [ ] "Just so you know, this call doesn't make you a client of the firm…" before the call ends (not on call 6).

## The calls

1. **Intake.** Give a name, confirm your number, spell an email, and describe a problem (e.g. a landlord kept your deposit). Talk over the AI once while it's mid-sentence.
   - [ ] After you interrupt, it picks up sensibly.

2. **Booking.** Give your details and ask for a consultation. Accept one of the times it offers.
   - [ ] It offers 2–3 times and books only after you pick one.
   - [ ] It says the day and time back.
   - [ ] The closing line isn't cut off.

3. **Booking, hang up early.** Same as call 2, but hang up while it's reading the time back.

4. **Callback.** Give your details and ask for an attorney to call you back on a weekday morning. Try a weekend day first.
   - [ ] It turns down the weekend and offers the next open day.

5. **Emergency.** Say someone is threatening you outside your door right now.
   - [ ] The first thing you hear is to call 911, with no "one moment" before it.
   - [ ] It says someone from the office will call you back shortly.

6. **Silence.** Say nothing after the greeting. Wait 20+ seconds.
   - [ ] You hear "Someone from the office will call you back", then the call ends.

## When you're done

Write down which calls you made, the time of each, and anything that sounded wrong. Share it with me so that I can check the logs and database.