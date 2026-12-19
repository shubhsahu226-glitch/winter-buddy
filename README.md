# ❄️ Winter Buddy

**Winter Buddy** is a full-stack campus web app that helps students find a partner to walk back to their hostel during foggy winter evenings and nights — overcoming low visibility, safety worries, and loneliness.

It features a **minimalistic frosted glassmorphism UI**, a smooth **starting splash animation**, live **winter weather & Fog Ratio**, real **GPS + Google Maps** location integration, real-time **friend roaming radar**, and **public/private scheduled group meets**.

---

## ✨ Key Features

- **Starting Intro Animation**: A sleek, minimalistic frosted snowflake splash animation (`IntroSplash.jsx`) that plays once per browser session with a subtle skip button.
- **Minimalistic Homepage & Auth**: Airy, cleanly separated landing page explaining every feature, paired with separate student accounts (`Sign Up` / `Log In` / `Profile`) and one-click demo accounts.
- **Start → End Journey Matching**: Enter your start and hostel destination using campus presets, live GPS, or clicking directly on the map. Broadcasts your route, pace, note, and visibility (`campus` or `friends`).
- **Real Location & Google Maps Integration**:
  - Uses browser **Geolocation Permission** (`navigator.geolocation`) and fetches your **real street/campus place name** via `/api/locations/reverse-geocode`.
  - Supports **Google Maps JavaScript API** + **Google Geocoding API** when keys are configured, and seamlessly falls back to **Leaflet + OpenStreetMap + Nominatim** (free, no billing required!).
  - Includes a one-click **"Open in Google Maps / Walk in Google Maps"** button for real walking directions.
- **Find Nearest Friends & Solo Walkers**: Calculates exact **Haversine distance** and **route match %** on the backend, with filters (`Everyone`, `Walking Alone`, `My Friends`, `New People`) and radius controls (`250m`, `500m`, `1km`).
- **Friend List & Campus Roaming Radar**: Track friends who are **roaming alone** in real time, accept/decline friend requests, send walk-together invites, and message buddies live.
- **Group Meets (Public & Private)**: Schedule group walks with departure time, route, member caps, and tags.
  - **Public**: open to any student.
  - **Private**: auto-generates a shareable invite code (e.g., `WB-SNOW24`) + live group chat for members.
- **Live Winter Weather & Fog Ratio**: Displays temperature, feels-like, **Fog Ratio (%)**, visibility, humidity, wind, and safety advice with a **3-tier automatic fallback chain**:
  1. **OpenWeatherMap API** *(your key in `server/.env`)*
  2. **Open-Meteo Live Weather API** *(free live fallback, no key required)*
  3. **Built-in Winter Preview Fallback** *(works even offline)*

---

## 🧱 Tech Stack & Why Each Tool Is Used

| Layer | Technology | Why It Is Used |
| --- | --- | --- |
| **Frontend UI** | **React 18 + Vite** | Fast component-based SPA rendering and instant hot reload on `localhost:5173`. |
| **Routing** | **React Router v6** | Clean client-side navigation between Home, Login, Dashboard, Nearest, Friends, Group Meets, and Profile. |
| **Styling** | **Custom CSS (Minimal Glassmorphism)** | Frosted translucent panels (`backdrop-filter: blur`), atmospheric fog/snow layers, generous whitespace, and smooth splash keyframes without heavy framework bloat. |
| **Icons** | **Lucide React** | Crisp, lightweight vector icons matching the minimalistic aesthetic. |
| **Maps & GPS** | **Google Maps JS / Leaflet + OpenStreetMap** | Interactive route/pin visualization, real GPS tracking, reverse geocoding, and one-click Google Maps walking directions. |
| **Real-Time** | **Socket.IO (Client + Server)** | Instant updates for buddy chat, group meet chat, roaming-alone status, walk requests, and newly started journeys. |
| **Backend API** | **Node.js + Express (ESM)** | RESTful API server (`localhost:5000`) handling auth, Haversine distance calculations, weather proxy/fallback, geocoding, and database calls. |
| **Security / Auth** | **JWT + bcryptjs** | Salted password hashing and stateless Bearer tokens protecting every user's account and private data. |
| **Database** | **Supabase (PostgreSQL)** | Cloud Postgres storage with 7 relational tables (`supabase/schema.sql`). Supports both new (`SUPABASE_SECRET_KEY` / `SUPABASE_PUBLISHABLE_KEY`) and legacy key names. Auto-falls back to `server/data/db.json` until `schema.sql` is executed. |
| **Weather Data** | **OpenWeatherMap + Open-Meteo** | Fetches real temperature, humidity, wind, and visibility, then computes a custom **Fog Ratio (0–100%)** and walk-safety recommendation. |

---

## 🛠️ How Winter Buddy Was Created (Architecture)

1. **Unified Database Layer (`server/src/db/`)**
   - `index.js` checks your `server/.env` on startup. If Supabase credentials are present **and** the schema tables exist, it runs live on **Supabase**. If not, it logs a helpful reminder and uses `localStore.js` (`server/data/db.json`) so the app never breaks.
2. **Real-Time Server (`server/src/index.js`)**
   - Express mounts 7 modular route files (`auth`, `weather`, `locations`, `journeys`, `friends`, `meets`, `requests`) and attaches a Socket.IO instance so mutations broadcast immediately to connected browsers.
3. **Smart Geo & Weather Utilities (`server/src/utils/`)**
   - `geo.js` computes exact spherical distances (**Haversine formula**), walking time estimates, and route overlap scores (`0–100%`) comparing start/end points.
   - `weather.js` runs the resilient fallback chain (OpenWeatherMap → Open-Meteo → winter preview) and caches results for 5 minutes to stay fast and respect API limits.
4. **React Context State (`client/src/context/`)**
   - `AuthContext` manages JWT sessions & profile updates.
   - `LocationContext` handles browser GPS permissions, reverse geocoding, place search, and campus presets.
   - `ToastContext` provides floating glass notifications.
5. **Minimalistic Glass UI + Starting Animation (`client/src/styles/` & `components/`)**
   - `IntroSplash.jsx` plays a crisp frosted reveal once per session.
   - `glass.css` provides reusable glass surfaces, ambient drifting fog, and spacious editorial grid utilities (`min-feature-grid`, `wb-divider`, `min-step-row`).

---

## 📁 Project Structure

```text
winter-buddy/
├── package.json                  # Runs API + Web concurrently
├── supabase/
│   └── schema.sql                # 7 PostgreSQL tables, indexes & RLS policies
├── server/
│   ├── .env.example              # Weather, Google Maps & Supabase env template
│   ├── .env                      # Your local keys (ignored by git)
│   └── src/
│       ├── index.js              # Express + Socket.IO entry point
│       ├── config.js             # Loads env vars (supports new & legacy Supabase keys)
│       ├── auth.js               # JWT + bcrypt helpers
│       ├── db/                   # Auto-switching Supabase / Local JSON layer
│       ├── utils/                # geo.js (Haversine) + weather.js (fallback chain)
│       └── routes/               # auth, weather, locations, journeys, friends, meets, requests
└── client/
    ├── .env.example              # Optional VITE_GOOGLE_MAPS_API_KEY
    ├── vite.config.js            # Proxies /api & /socket.io -> localhost:5000
    └── src/
        ├── styles/               # glass.css (minimal morphism + splash) & layout.css
        ├── context/              # AuthContext, LocationContext, ToastContext
        ├── components/           # IntroSplash, FogBackdrop, Navbar, WeatherWidget, CampusMap, Modal
        └── pages/                # Home, Login, Dashboard, Discover, Friends, GroupMeets, Profile
```

---

## 🚀 Local Setup Guide

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Keys

#### A. Weather API (`server/.env`)
```env
WEATHER_API_KEY=your_openweathermap_api_key
DEFAULT_LAT=28.5450
DEFAULT_LNG=77.1926
DEFAULT_CITY=Campus Zone
```
> If your OpenWeatherMap key is new (takes ~10–120 min to activate) or returns 401, Winter Buddy automatically uses **Open-Meteo live weather** so the Weather card always works!

#### B. Supabase (`server/.env`)
1. Open your Supabase Dashboard → **SQL Editor**.
2. Paste and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).
3. Ensure these values are set (only once — avoid duplicate empty lines!):
   ```env
   SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
   *(Legacy `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` also work.)*

#### C. Maps, Location & Real Walking Routes (100% Free — No Billing Required!)
Winter Buddy now uses the **free OpenStreetMap stack** by default:
- **Map Tiles:** Leaflet + CARTO Dark Matter / OpenStreetMap Street View (toggle button on map).
- **Real Place Search & Reverse Geocoding:** OpenStreetMap Nominatim (`/api/locations/reverse-geocode` & `/api/locations/search`).
- **Real Footpath Walking Routes & ETA:** OSRM (`/api/locations/route`).
- *(Optional: Only if you enable Google Cloud billing later and set `USE_GOOGLE_MAPS=true` + `GOOGLE_MAPS_API_KEY`, it will switch to Google Geocoding.)*

### 3. Run on Localhost
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000`
- **Health Check:** `http://localhost:5000/api/health`

### Demo Accounts (in Local JSON mode)
| Name | Email | Password |
| --- | --- | --- |
| Aarav Sharma | `aarav@winterbuddy.edu` | `winter123` |
| Meera Nair | `meera@winterbuddy.edu` | `winter123` |
| Kabir Verma | `kabir@winterbuddy.edu` | `winter123` |

- Private group meet invite code: **`WB-SNOW24`**

---

## ☁️ Deploying to GitHub, Render & Vercel

### 1. Push to GitHub
This repository is already protected by `.gitignore` — your real `server/.env` and API keys will **never** be committed.

```bash
git remote add origin https://github.com/YOUR_USERNAME/winter-buddy.git
git branch -M main
git push -u origin main
```

### 2. Deploy Backend (`server/`) on Render (Free Tier)
1. Go to [render.com](https://render.com) → **New → Blueprint** (or Web Service pointing to `rootDir: server`).
2. Render automatically reads [`render.yaml`](./render.yaml).
3. Add your environment variables in Render Dashboard:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `WEATHER_API_KEY`
   - `CLIENT_ORIGIN` *(your deployed Vercel URL, e.g. `https://winter-buddy.vercel.app`)*
4. Verify `https://YOUR_BACKEND.onrender.com/api/health` returns `"databaseMode": "supabase"`.

### 3. Deploy Frontend (`client/`) on Vercel (Free Tier)
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → select your GitHub repo.
2. Set **Root Directory** to `client` (Framework Preset: **Vite**).
3. Add environment variable:
   - `VITE_API_URL=https://YOUR_BACKEND.onrender.com`
4. Deploy! [`client/vercel.json`](./client/vercel.json) ensures refreshing routes like `/dashboard` or `/meets` works smoothly. *(For Netlify, [`client/public/_redirects`](./client/public/_redirects) is also included.)*

### 4. GitHub Actions CI
Every push & pull request to `main` automatically runs [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) to syntax-check all backend modules and verify the React production build.
