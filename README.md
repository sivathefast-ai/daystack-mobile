# Daystack Mobile

Companion offline-first mobile app for **[Daystack](https://github.com/sivathefast-ai/daystack)** — uniting personal finances, workouts, tasks & focus timers, and Markdown notes in one place.

## Features
- **Money & Expense Tracker** — Quick debit/credit logging, category budgets, and spending insights
- **Fitness & Workout Tracker** — Exercise templates, sets/reps logging, streaks, and progress metrics
- **To-Do, Habits & Focus Timer** — My Day planner, hobbies, and Pomodoro timer
- **Notes & Knowledge Base** — Offline Markdown notes, tags, folders, and checklists
- **Offline-First + Sync** — Local storage on device with optional Supabase cloud sync

## Tech Stack
- **Expo / React Native** (TypeScript)
- **Local Storage:** `expo-sqlite` / `AsyncStorage`
- **Backend / Sync:** Supabase (`@supabase/supabase-js`)

## Getting Started

```bash
npm install
npx expo start
```

### Environment Variables
Create a `.env.local` file (ignored by Git):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```