# MathScribe AI - Whiteboard Math Tutor

An AI math tutor built with Next.js App Router, Excalidraw, KaTeX, and Google Gemini.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   Copy `.env.example` to `.env.local` (already created for local dev) and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run build` — Build production bundle and run type checks
- `npm run start` — Start production server
