# BijliPilot: pitch notes

## Problem
In Karachi, K-Electric publishes maintenance outages as long feeder lists in news posts and notices.
A student or a household has to find their feeder, read the window, and then work out by hand what to do before, during and after it.
People miss deadlines (uploads, online classes, work) or find their laptop dead when the power goes.

## What BijliPilot is
A planning agent for one day. You pick your feeder, write your tasks in English or Roman Urdu,
and it returns a schedule that avoids the outage, plus a calendar file with outage reminders.

## Why it is an agent and not a form
The agent runs a loop, and every stage shows its result in the "What the agent did" panel.

1. **Monitor**: loads outage records.
2. **Verify**: drops records with a wrong date or an invalid interval.
3. **Parse**: Gemini turns free text into tasks and lists every value it guessed. Without a key, a rules parser does the same for simple sentences.
4. **Prep**: adds a "charge devices" task that must finish before the outage, unless the user has backup power or already plans to charge.
5. **Schedule**: a deterministic solver places tasks by priority and deadline, fills gaps, and avoids outages.
6. **Critique / stress test**: re-plans with the outage ending 1 hour late and reports which tasks move or fail. Outages often overrun, so this is the risk a person forgets.
7. **Repair**: for each task that does not fit, it computes concrete fixes (backup power, later deadline, shorter task). One click applies a fix and the plan is recomputed.
8. **Act**: exports `.ics` with the tasks, the outage, and an alarm 30 minutes before the outage.

## The design decision to explain
The LLM only reads text. It never picks times. Scheduling is plain TypeScript with unit tests (33 tests),
so a plan cannot contain an invented slot, and it still works when the model is down or no key is set.
Model output is validated with Zod before use.

## Demo (2 minutes)
1. Feeder HINGORABAD. Outage 10:00–17:00 shows on the day bar. Power-available windows are listed.
2. Type: `assignment upload karna hai 2 baje se pehle, 30 min. laptop charge karna hai 1 ghanta. report likhna 2 ghante`
3. Show "Check what I understood": the parser says it assumed 30 min or 14:00. Edit one value and the plan changes.
4. Show a task that does not fit and click one of its fix buttons.
5. Show the stress-test box: "If the outage ends 1 hour late".
6. Switch on "What if the outage starts 2 hours earlier?" and watch the plan and the score change.
7. Download `.ics` and open it in a calendar app.

## Honest limits
- Outage data is a fixture for 25 Dec 2026 (3 feeders) taken from a news report. There is no live K-Electric feed.
- One day, one feeder at a time.
- The rules parser is basic. Gemini handles messy input better.
- Outages are announcements, not guarantees. The stress test is there for that reason.

## Next
Live source for outage data, multiple days, notifications, more feeders.
