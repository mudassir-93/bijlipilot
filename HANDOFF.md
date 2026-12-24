# BijliPilot ⚡️ Handoff Guide

This document provides everything you need to take over the project, run it locally, and submit it for **CodeStorm Karachi Hack Day 2026**.

## 🔗 Project Links
- **GitHub Repository:** [https://github.com/mudassir-93/bijlipilot](https://github.com/mudassir-93/bijlipilot)
- **Live Production URL:** [https://bijlipilot-93.netlify.app](https://bijlipilot-93.netlify.app)
- **Roadmap (Issues):** [https://github.com/mudassir-93/bijlipilot/issues](https://github.com/mudassir-93/bijlipilot/issues)

## 🛠 Tech Stack Summary
- **Next.js 15 (App Router)** + **TypeScript**
- **Tailwind CSS** (Dark Navy / Electric Yellow theme)
- **Google Gemini 1.5 Flash SDK** (Strictly for Natural Language → JSON parsing)
- **Custom Deterministic Scheduler** (Interval-based logic to avoid hallucinations)
- **Netlify CLI** (Used for deployment)

## 🚀 How to Start (Local Development)
1. **Clone & Install:**
   ```bash
   git clone https://github.com/mudassir-93/bijlipilot.git
   cd bijlipilot
   npm install
   ```
2. **Setup Environment:**
   Create a `.env.local` file:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   GEMINI_MODEL=gemini-1.5-flash
   ```
3. **Run:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## 📺 Demo Walkthrough Script (2 Minutes)
Use this script for your Devpost video or live demo:
1. **Introduction (15s):** "I'm Mudassir, and this is BijliPilot. We help Karachi students plan their day around power outages."
2. **The Problem (15s):** "Outage lists are hard to read. Planning tasks like charging laptops or uploading assignments is a manual headache."
3. **The Logic (30s):** "BijliPilot uses Gemini to parse natural language goals and a custom TS engine to fit those tasks into power-available slots."
4. **Live Scenario (30s):** "I'll select the Hingorabad feeder. I tell it: 'Charge laptop for 1 hour, upload work at 1 PM'. It identifies the 10 AM-5 PM outage and schedules everything for 8 AM."
5. **Simulation (20s):** "Switch on 'Expanded Outage'. The scheduler immediately detects a conflict and explains why the plan is no longer feasible."
6. **Conclusion (10s):** "Download the .ics, sync it to your calendar, and stay productive."

## 🏗 Agentic Architecture
I've implemented a **multi-module orchestrator** pattern:
- **Monitor:** `lib/agents/data-agent.ts` - Handles the outage data source.
- **Verify:** `lib/agents/data-agent.ts` - Validates freshness (Dec 25, 2026 check).
- **Plan (Parser):** `lib/agents/plan-agent.ts` - Uses Gemini to turn "Urdu/English" into JSON.
- **Plan (Scheduler):** `lib/scheduler.ts` - The "brain" that solves the time-slot math.
- **Act:** `app/page.tsx` - The UI that handles user confirmation and calendar export.

## ⚠️ Important Notes
- **Deployment:** I used **Netlify CLI** for the deployment. The `netlify.toml` is configured to handle Next.js App Router.
- **MCP:** A Netlify MCP server was added to this workspace. You can use it within Gemini CLI to manage your site (check status, list deploys, etc.).
- **Reliability:** If Gemini fails or returns bad JSON, the app is built to handle errors gracefully without crashing the UI.

Good luck with the Hackathon! ⚡️
