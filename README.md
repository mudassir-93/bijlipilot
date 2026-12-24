# BijliPilot ⚡️
### *Turning Karachi's Outages into Executable Action Plans*

**Built for CodeStorm Karachi Hack Day 2026**  
**Track:** Bijli Buddy (Power at Home)  
**Status:** MVP (Submission Ready)

[![Netlify Status](https://api.netlify.com/api/v1/badges/your-id/deploy-status)](https://app.netlify.com/start/deploy?repository=https://github.com/mudassir-93/bijlipilot)
[![GitHub Issues](https://img.shields.io/github/issues/mudassir-93/bijlipilot)](https://github.com/mudassir-93/bijlipilot/issues)

## 🚀 The Problem
Karachi households face significant productivity losses due to scheduled and unscheduled power outages. While outage dashboards exist, they leave the burden of **planning** on the user. Students and professionals struggle to find optimal windows for high-electricity tasks like laptop charging, assignment uploads, or machine-dependent work.

## 💡 The Solution: BijliPilot
BijliPilot is an **agentic task scheduler** that doesn't just show you when the power is out—it tells you when to work. By combining LLM-powered natural language parsing with a deterministic constraint-solving engine, BijliPilot generates a non-conflicting daily schedule tailored to your neighborhood's power availability.

## ✨ Key Features
- **Natural Language Orchestrator:** Input tasks in English or Roman Urdu. "Bijli jane se pehle laptop charge karlo" is understood.
- **Agentic Workflow:**
    - **Monitor:** Continuous ingestion of verified outage fixtures.
    - **Verify:** Rejects stale data and validates time-window consistency.
    - **Plan:** Gemini extracts task parameters; Scheduler solves for the optimal slot.
    - **Act:** Visual timeline, conflict alerts, and instant `.ics` calendar export.
- **Resilient Design:** Works with cached data during API downtime.
- **Outage Simulation:** A "What-If" mode to test schedule robustness against expanded outage windows.

## 🛠 Tech Stack
- **Frontend:** Next.js 15, Tailwind CSS (Mobile-First)
- **AI:** Google Gemini 1.5 Flash (via `@google/generative-ai`)
- **Reliability:** Zod, Jest, date-fns
- **Hosting:** Netlify

## 🗺 Roadmap & Future Vision
We have a clear path beyond the MVP. View our [GitHub Issues](https://github.com/mudassir-93/bijlipilot/issues) for:
- [ ] Real-time KE API / Scraper integration.
- [ ] Multi-feeder household profiles.
- [ ] Community-sourced "Live Outage" reporting (Waze for Bijli).
- [ ] RAG-powered news parsing for unscheduled alerts.

## 📦 Setup & Installation
```bash
git clone https://github.com/mudassir-93/bijlipilot.git
cd bijlipilot
npm install
cp .env.example .env.local # Add your GEMINI_API_KEY
npm run dev
```

---
Built with ❤️ in Karachi for **CodeStorm 2026**.
