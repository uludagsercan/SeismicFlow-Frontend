# SeismicFlow Frontend

A modern web application for real-time seismic device monitoring and management. Built with React, TypeScript, and Vite.

## Features

- **Dashboard** — Live overview of device statuses, active/inactive counts, channel totals, and real-time waveform charts
- **Device Management** — List, filter, and inspect seismic devices with channel-level detail
- **Interactive Map** — Geographic visualization of device locations using Leaflet
- **Tenant Management** — Multi-tenant support for managing organizations
- **Authentication** — JWT-based login with protected routes
- **Auto-refresh** — Data polling for near-real-time updates (10–30 second intervals)

## Tech Stack

| Layer | Library |
|---|---|
| UI Framework | React 18 + TypeScript |
| Build Tool | Vite |
| Routing | React Router v6 |
| Data Fetching | TanStack Query (React Query) v5 |
| Charts | Recharts |
| Map | React Leaflet + Leaflet |
| Component Library | Radix UI |
| Styling | Tailwind CSS |

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
git clone https://github.com/uludagsercan/SeismicFlow-Frontend.git
cd SeismicFlow-Frontend
npm install
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
src/
├── api/              # API client functions
├── components/
│   ├── layout/       # App shell, sidebar, navigation
│   └── ui/           # Reusable UI components (Card, Badge, Spinner, etc.)
├── contexts/         # React contexts (AuthContext)
├── hooks/            # Custom React hooks
├── pages/
│   ├── DashboardPage.tsx
│   ├── DevicesPage.tsx
│   ├── DeviceDetailPage.tsx
│   ├── MapPage.tsx
│   ├── TenantsPage.tsx
│   └── LoginPage.tsx
├── types/            # TypeScript type definitions
└── utils/            # Helper functions (formatting, color mapping, etc.)
```

## Environment

Configure the API base URL before running. Create a `.env` file in the project root:

```env
VITE_API_BASE_URL=http://your-api-server/api
```

## License

MIT
