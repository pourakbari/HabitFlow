# HabitFlow

A liquid-glass habit tracker built with Next.js, TypeScript, Appwrite and a small Flask API service.

## Stack
- Next.js + React + TypeScript
- Appwrite Auth + TablesDB
- Framer Motion + Lucide
- Flask API (Render-ready)
- Vercel frontend

## Appwrite setup
Uses Appwrite project `classshare` and database `classshare-db`, with HabitFlow-prefixed tables `hf_habits`, `hf_logs`, and `hf_goals`. These are separate from ClassShare's existing tables. Keep row-level security enabled and assign user-specific row permissions. Never place an Appwrite API key in browser code.

## Environment
Copy `.env.example` to `.env.local` and set the public Appwrite endpoint, project ID, and database ID.

## Local development
Run `npm install` then `npm run dev`.

## Deployment
Connect the repository to Vercel. The Flask health service can be deployed from `backend/` with the included `render.yaml`.

Habit check-ins are private to the signed-in user. A slip is recorded as information, not failure.
