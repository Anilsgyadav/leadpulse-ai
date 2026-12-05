# LeadPulse AI — International Hot Lead Radar & Agency CRM

A clean, self-hosted **AI Hot Lead Radar + Outreach & Follow-Up CRM** built for Web Development & Full-Service Digital Marketing agencies targeting **Australia, Canada, Dubai (UAE), UK, and USA**.

## Features
- **Real-Time Live Lead Radar:** Auto-scans Reddit (`r/forhire`, `r/smallbusiness`, `r/shopify`, `r/ecommerce`, `r/dubai`, etc.), Hacker News, Remotive & WeWorkRemotely feeds, Custom RSS (Google Alerts), and optional Google Web X-Ray Search.
- **AI Gatekeeper & Scorer:** Filters out `[For Hire]` / agency self-promoters, detects target country & services (`Web Dev`, `Shopify`, `WordPress`, `Meta Ads`, `Social Media`, `SEO`), scores urgency `1–10`, and writes tailored **Email**, **DM**, and **WhatsApp** pitches. Supports **Google Gemini API**, **OpenAI API**, or the **Built-in Smart Engine** (works offline with zero API keys).
- **Instant Alerts:** Real-time HTML Email alerts (SMTP / Gmail App Password), Telegram Bot, or Discord Webhook when hot leads arrive.
- **Outreach History & Auto Follow-Up CRM:** Kanban + Detailed Table view tracking every lead's channel (`Email`, `WhatsApp`, `LinkedIn DM`, `Reddit DM`), exact message sent, notes timeline, and automatic `Follow-Up Due` reminders (`Day 2 / 3 / 5 / 7`).
- **1-Click Quick Capture:** Paste any LinkedIn, Facebook Group, or X post to extract details and generate pitches instantly.
- **Prospect Website & Meta Pixel Auditor:** Check any website for HTTPS, speed, mobile viewport, tech stack (Shopify/WordPress/Webflow), Meta Pixel, Google Tag, and public emails to generate high-converting audit pitches.

## Quick Start
```bash
# Development mode (API + React Vite hot reload)
npm run dev

# Or Production mode (builds React app and serves everything on http://localhost:3001)
npm run build
npm start
```

Open **http://localhost:3001** (production) or **http://localhost:5173** (dev), go to **Alerts & Settings** to add your Gemini API key and Gmail App Password, and click **Scan Live Leads**!
