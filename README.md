# BijliPilot ⚡️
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
- **Zero-Friction UI:** Mobile-first dashboard designed for quick input during load-shedding intervals.

## 💻 Tech Implementation
- **Next.js 15:** Core framework with App Router.
- **Deterministic Engine:** Scheduling logic is written in TypeScript to ensure reliability (unlike LLM-only scheduling which can hallucinate times).
- **Gemini 1.5 Flash:** Used strictly for text-to-JSON parsing of tasks.
- **Validation:** Every input and model output is validated via Zod.

## 📦 Local Setup
```bash
git clone https://github.com/mudassir-93/bijlipilot.git
cd bijlipilot
npm install
# Add GEMINI_API_KEY to .env.local
npm run dev
```

## 🗺 Roadmap
- [ ] Direct scraping of KE's load-shedding portal.
- [ ] Support for multiple household feeders.
- [ ] Push notifications for upcoming outage windows.

Built for **CodeStorm 2026** by mudassir-93.
