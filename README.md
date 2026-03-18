# Expense Tracker

A full-stack expense tracking application built with **React + Vite** on the frontend and a **serverless AWS backend** (Lambda + DynamoDB + API Gateway). Deployed on Netlify with infrastructure managed via AWS SAM.

## Live Demo

[View on Netlify](https://your-app.netlify.app) <!-- Replace with your Netlify URL -->

---

## Features

- **Add, Edit & Delete** expenses with full client-side validation
- **7 spending categories** — Food & Drinks, Housing, Transport, Utilities, Health, Shopping, Education
- **Configurable monthly budget** — set and update your spending limit directly from the sidebar
- **Month-by-month navigation** — browse analytics for any past or current month
- **Real-time KPI cards** — Total Spent, Transaction Count, Top Category, Budget Remaining
- **Daily Spend Trend** bar chart (Recharts, lazy-loaded for performance)
- **Category Split** donut chart with interactive legend
- **Export to CSV** — one-click download of all expense records
- **Dual-mode storage** — AWS DynamoDB in production, localStorage in local dev (zero config)
- **Loading & error states** with dismissible toast notifications

---

## Tech Stack

### Frontend

| Technology | Version |
|---|---|
| React | 19 |
| Vite | 7 |
| Tailwind CSS | 3.4 |
| Recharts | latest |

### Backend

| Technology | Role |
|---|---|
| AWS Lambda (Node.js 20) | API compute |
| Amazon DynamoDB | NoSQL database (PAY_PER_REQUEST) |
| Amazon API Gateway | HTTP routing |
| AWS SAM | Infrastructure-as-code |

### Deployment

| Service | Purpose |
|---|---|
| Netlify | Frontend hosting + CI/CD |
| AWS (us-east-1) | Serverless backend |

---

## Architecture

```
Browser (Netlify)
       │
       ▼  VITE_API_URL (optional)
API Gateway ──► Lambda (Node 20) ──► DynamoDB
                  expenses.js         PAY_PER_REQUEST
```

> If `VITE_API_URL` is not set, the app falls back to **localStorage** — no AWS account needed for local development.

---

## Getting Started

### Local Development (localStorage mode)

```bash
git clone https://github.com/segunodumuso002/expensetracker.git
cd expensetracker
npm install
npm run dev
```

No environment variables needed. Data is saved to your browser's localStorage.

---

### Backend Deployment (AWS SAM)

**Prerequisites:** AWS CLI, SAM CLI, AWS account with IAM permissions for Lambda + DynamoDB + API Gateway.

```bash
cd backend
npm install
sam build
sam deploy --guided
```

After deploy completes, copy the `ApiUrl` value from the Outputs section — you'll need it for Netlify.

---

### Frontend Deployment (Netlify)

1. Push the repo to GitHub
2. Connect the repo to Netlify
3. Configure build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Add an environment variable under **Site Settings → Environment Variables**:

| Variable | Value |
|---|---|
| `VITE_API_URL` | Your API Gateway URL (e.g. `https://xxxx.execute-api.us-east-1.amazonaws.com/Prod`) |

5. Trigger a redeploy.

---

## Project Structure

```
├── src/
│   ├── App.jsx                   # Main application component
│   ├── components/
│   │   └── AnalyticsCharts.jsx   # Lazy-loaded Recharts charts
│   ├── services/
│   │   └── expenseService.js     # API / localStorage abstraction layer
│   └── index.css                 # Tailwind directives + global styles
├── backend/
│   ├── src/handlers/
│   │   └── expenses.js           # Lambda CRUD handler
│   ├── template.yaml             # AWS SAM infrastructure template
│   └── package.json
├── netlify.toml                  # Netlify build config + SPA redirect
└── .env.example                  # Environment variable reference
```

---

## Environment Variables

| Variable | Description | Required |
|---|---|---|
| `VITE_API_URL` | AWS API Gateway base URL | No — falls back to localStorage |

---

## Author

[Segun Odumeso](https://github.com/segunodumuso002)
