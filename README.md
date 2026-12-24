# BijliPilot ⚡️ - CodeStorm Karachi Hack Day 2026

BijliPilot is a hackathon MVP built for **CodeStorm Karachi Hack Day 2026** under the **Bijli Buddy (Power at Home)** track. It helps Karachi households and students automatically plan electricity-dependent tasks around scheduled power outages.

[![Netlify Status](https://api.netlify.com/api/v1/badges/your-id/deploy-status)](https://app.netlify.com/start/deploy?repository=https://github.com/mudassir-93/bijlipilot)

## 🚀 Mission
Turn reported outage information into executable, personalized schedules. No more guessing when to charge your laptop or upload your assignments.

## 🎯 Hackathon Details
- **Event:** CodeStorm Karachi Hack Day 2026
- **Track:** Bijli Buddy (Power at Home)
- **Goal:** Solving local energy challenges through AI and automation.

## ✨ Features
- **Natural Language Input:** Tell BijliPilot your goals in English or Roman Urdu (e.g., "Assignment upload karni hai 2pm tak, laptop charge karna hai 1 hour").
- **Agentic Workflow:** Specialized modules for Monitoring, Verifying, Planning, and Acting.
- **Deterministic Scheduling:** A custom engine that ensures tasks never overlap with outage windows or user availability boundaries.
- **Outage Simulation:** Test your plan against "what-if" scenarios (e.g., if a 10:00–17:00 outage expands to 08:00–17:00).
- **Calendar Export:** Download your feasible schedule as an `.ics` file for Google Calendar or Outlook.

## 🛠 Tech Stack
- **Framework:** Next.js 15 (App Router), TypeScript, Tailwind CSS.
- **AI Engine:** Google Gemini (via `@google/generative-ai`).
- **Validation:** Zod for structured data.
- **Scheduling:** Custom interval-based algorithm with `date-fns`.
- **Icons:** Lucide-React.
- **Deployment:** [Netlify](https://www.netlify.com/)

## 📦 Setup

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/mudassir-93/bijlipilot.git
    ```
2.  **Install dependencies:**
    ```bash
    npm install
    ```
3.  **Environment Variables:**
    Create a `.env.local` file and add your Google Gemini API Key:
    ```env
    GEMINI_API_KEY=your_key_here
    GEMINI_MODEL=gemini-1.5-flash
    ```
4.  **Run Development Server:**
    ```bash
    npm run dev
    ```

## 🏗 Architecture (Agentic Modules)
1.  **Monitor:** Ingests public outage data (currently using pre-validated fixtures from Times of Karachi).
2.  **Verify:** Validates the date, feeder, and consistency of reports. Rejects stale or conflicting notices.
3.  **Plan:** 
    - **Parser (Gemini):** Extracts structured tasks from natural language.
    - **Scheduler:** Calculates non-overlapping slots avoiding outages.
4.  **Act:** Renders the interactive timeline and provides conflict feedback.

## ⚠️ Limitations & Disclosure
- **AI Use:** This application uses Google Gemini for natural language parsing. Scheduling is deterministic to ensure reliability.
- **Data Source:** Uses reported maintenance schedules from K-Electric and public news sources. It does not predict unscheduled load-shedding.
- **Demo Mode:** Uses a cached fixture for Dec 25, 2026, Hingorabad feeder (10:00–17:00) to ensure a stable hackathon demo.

---
Built for **CodeStorm Karachi 2026** by mudassir-93.
