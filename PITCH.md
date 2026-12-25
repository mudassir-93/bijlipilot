# BijliPilot: pitch notes

## Problem
In Karachi, K-Electric publishes maintenance outages as long feeder lists in news posts and notices.
A student or a household has to find their feeder, read the window, and then work out by hand what to do before, during and after it.
People miss deadlines (uploads, online classes, work) or find their laptop dead when the power goes.

## What BijliPilot is
A planning agent for one day. You pick your feeder, write your tasks in English or Roman Urdu,
and it returns a schedule that avoids the outage, plus a calendar file with outage reminders.

## What makes it different
Most days the outage that hurts is not the announced one. It is the unannounced load-shedding.
BijliPilot plans for both:
- **Announced outages** come from the KE notice data.
- **Likely outages** come from community reports. Users tap "Light gayi" and "Light aayi". The agent turns the history into an
  outage chance for each hour and plans around hours that are outage-prone on at least half of the observed days.
- **Backup is a runtime, not a switch.** A UPS that runs 90 minutes can carry a task inside an outage until the budget is used.
  If a task needs more, the agent says exactly how many minutes of backup it would need.

## Why it is an agent and not a form
The agent runs a loop, and every stage shows its result in the "What the agent did" panel.

1. **Monitor**: loads outage records.
2. **Verify**: drops records with a wrong date or an invalid interval.
3. **Parse**: Gemini turns free text into tasks and lists every value it guessed. Without a key, a rules parser does the same for simple sentences.
4. **Forecast**: builds hourly outage chances from reports and adds "likely outage" windows (amber on the day bar).
5. **Prep**: adds a "charge devices" task that must finish before the outage, unless the user has backup power or already plans to charge.
6. **Schedule**: a deterministic solver places tasks by priority and deadline, fills gaps, and avoids outages.
7. **Critique / stress test**: re-plans with the outage ending 1 hour late and reports which tasks move or fail. Outages often overrun, so this is the risk a person forgets.
8. **Repair**: for each task that does not fit, it computes concrete fixes (backup power, later deadline, shorter task). One click applies a fix and the plan is recomputed.
9. **Act**: exports `.ics` with the tasks, the outage, and an alarm 30 minutes before the outage, or shares a text briefing on WhatsApp.

## The design decision to explain
The LLM only reads text. It never picks times. Scheduling is plain TypeScript with unit tests (44 tests),
so a plan cannot contain an invented slot, and it still works when the model is down or no key is set.
Model output is validated with Zod before use.

## Demo (2 minutes)
1. Feeder HINGORABAD. Outage 10:00–17:00 shows on the day bar. Power-available windows are listed.
2. Type: `assignment upload karna hai 2 baje se pehle, 30 min. laptop charge karna hai 1 ghanta. report likhna 2 ghante`
3. Show "Check what I understood": the parser says it assumed 30 min or 14:00. Edit one value and the plan changes.
4. Show a task that does not fit and click one of its fix buttons.
5. Show the stress-test box: "If the outage ends 1 hour late".
6. Turn on the sample history, show the amber likely-outage window, and the "past days had an outage at this time" note on a task. Set the backup to 90 minutes and show a task running on backup.
7. Switch on "What if the outage starts 2 hours earlier?" and watch the plan and the score change.
8. Download `.ics`, or share the briefing on WhatsApp and open it in a calendar app.

## Honest limits
- The forecast needs at least 3 days of reports for a feeder. Until then the app shows a clearly labelled **sample history** (made-up data) so the feature can be demoed. Reports are not verified, so a rate limit and duplicate filter are the only protection against bad input.
- The WhatsApp briefing is a share link. There is no bot that messages users by itself.
- Outage data is a fixture for 25 Dec 2026 (3 feeders) taken from a news report. There is no live K-Electric feed.
- One day, one feeder at a time.
- The rules parser is basic. Gemini handles messy input better.
- Outages are announcements, not guarantees. The stress test is there for that reason.

## Next
Live source for outage data, multiple days, notifications, more feeders.
