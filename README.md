# BijliPilot️
### Practical Task Scheduling for Karachi's Power Outages

**CodeStorm Karachi Hack Day 2026** | **Track:** Bijli Buddy

BijliPilot is a utility for students and households in Karachi to manage their day around K-Electric maintenance schedules. Instead of manually cross-referencing feeder lists and task lists, BijliPilot automates the scheduling logic.

## 🛠 What it actually does
1.  **Ingests Maintenance Data:** Uses verified schedules (e.g., Dec 25, 2026 fixture for Hingorabad).
2.  **Parses Tasks:** Converts natural language (English/Roman Urdu) into structured durations and deadlines using a single LLM pass.
3.  **Solves Constraints:** A deterministic algorithm finds non-overlapping time slots that avoid reported outage windows and stay within user-defined availability.
4.  **Generates Schedule:** Provides a visual timeline and a downloadable `.ics` file for calendar integration.

## 🚀 Key Features
- **Hingorabad Demo Case:** Pre-loaded with the 10:00–17:00 outage window for Dec 25.
- **Conflict Handling:** If a 30-min task is due at 2 PM but the power is out from 10 AM to 5 PM, it warns you and offers a slot before the outage starts.
- **Simulation Mode:** Test how your schedule breaks if an outage is expanded (e.g., starting at 08:00 instead of 10:00).
- **Agent loop:** parse (with listed assumptions) → add prep task → schedule → stress test (outage 1 h late) → repair with one-click fixes → export `.ics` with outage alarms. See `PITCH.md`.
- **Backup runtime:** UPS minutes are a budget per outage, not an on/off switch.
- **Community reports:** `/api/reports` stores "light gayi / aayi" taps (Netlify Blobs, in-memory when run locally) and turns them into hourly outage chances.
- **Gap filling:** Lower-priority tasks use free time that higher-priority tasks leave open.

## 💻 Tech Implementation
- **Next.js (App Router)** with shadcn/ui components and Tailwind CSS v4.
- **Deterministic Engine:** Scheduling logic is written in TypeScript to ensure reliability (unlike LLM-only scheduling which can hallucinate times).
- **Gemini:** Used only for text-to-JSON parsing of tasks. Model is set with `GEMINI_MODEL` (default `gemini-2.5-flash`).
- **Validation:** Every input and model output is validated via Zod.

## 📦 Local Setup
```bash
git clone https://github.com/mudassir-93/bijlipilot.git
cd bijlipilot
npm install
cp .env.example .env.local   # then set GEMINI_API_KEY
npm run dev
npm test
```

## 🗺 Roadmap
- [ ] Direct scraping of KE's load-shedding portal.
- [ ] Support for multiple household feeders.
- [ ] Push notifications for upcoming outage windows.

Built for **CodeStorm 2026** by mudassir-93.
