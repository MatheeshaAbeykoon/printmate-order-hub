# PrintMate Order Hub

[![QA Automation & CI Pipeline](https://github.com/MatheeshaAbeykoon/printmate-order-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/MatheeshaAbeykoon/printmate-order-hub/actions/workflows/ci.yml)

A full-stack **Print Shop Order, Live Pricing, and Real-Time Notification System** built with **React, Node.js (Express + SQLite), Socket.io, and Browser Web Push**, engineered alongside a complete **QA Test Automation & Documentation Suite** (Vitest, Supertest, Playwright E2E, and GitHub Actions CI).

---

## Key Features

- **Customer Print Order Portal:** Upload PDF/Office/Image files (with automatic PDF page-count estimation), choose paper size (`A4`, `A3`, `Legal`), color mode (`B&W` / `Full Color`), duplex (`Single` / `Double-Sided`), binding (`Staple`, `Spiral`, `Hard Cover`), laminated cover, and `Urgent Express` priority.
- **Transparent Live Price Breakdown (LKR):** Real-time itemized quote calculation with automatic bulk student discounts (**10% off** at `50+` total pages, **15% off** at `200+` total pages) plus a dedicated **Price List** catalog view.
- **Instant Shop Notifications & Live Queue:** The moment a customer submits an order, the Shop Dashboard receives an instant live toast alert, notification chime, unread bell badge, and Browser Push Notification — with urgent orders prioritized at the top.
- **Live Order Tracking & Completion Alert:** As the shop advances an order (`Placed` -> `Accepted` -> `Printing` -> `Ready for Pickup`), the customer's tracker updates live without refreshing and triggers an immediate **"Printout Ready for Pickup!"** alert when finished.

---

## System Architecture

```mermaid
flowchart LR
    C["Customer Browser (React + Vite)"] -- "POST /api/orders (Multipart)" --> API["Express REST API (Node 24)"]
    API -- "Calculate LKR Quote" --> PE["Pricing Engine (EP/BVA Tested)"]
    API -- "Persist Orders & Alerts" --> DB[("SQLite (node:sqlite)")]
    API -- "Socket.io (role:shop)" --> S["Shop Owner Dashboard"]
    S -- "PATCH /api/orders/:id/status (ready)" --> API
    API -- "Socket.io + Web Push (VAPID)" --> C
```

---

## QA Engineering & Test Automation Portfolio

This project is structured as a complete **Software Quality Assurance (QA)** showcase following the Test Automation Pyramid and ISTQB test design principles:

### 1. Automated Test Suites (`26 Automated Checks`)
- **Unit Testing (`tests/unit/pricing.test.js` — 14 tests):**
  - *Equivalence Partitioning (EP)* across paper sizes, color modes, duplexing, binding, and add-ons.
  - *Boundary Value Analysis (BVA)* on bulk discount thresholds (`49` vs `50` pages for 10% off; `199` vs `200` pages for 15% off) and min/max quantity limits (`1..5000` pages, `1..1000` copies).
  - *Negative Testing* for zero, negative, float, and unsupported enum inputs.
- **API & WebSocket Integration Testing (`tests/api/orders.api.test.js` — 9 tests):**
  - Isolated `:memory:` SQLite testing with **Supertest** & **Socket.io Client**.
  - Covers multipart file upload/download, queue priority ordering, invalid payload validation (`400`/`404`), VAPID Web Push subscription, and real-time Socket.io event delivery.
- **End-to-End Multi-Browser UI Automation (`tests/e2e/printshop.spec.js` — 3 tests):**
  - Powered by **Playwright** using two concurrent isolated browser contexts (`shopContext` + `customerContext`) to verify live notifications from order creation to *Ready for Pickup* without page reloads.

### 2. Formal QA Documentation (`docs/qa/`)
- [** QA Test Plan**](docs/qa/TEST_PLAN.md) — Test scope, strategy, test pyramid, entry/exit criteria, and defect severity matrix.
- [** Test Cases Specification**](docs/qa/TEST_CASES.md) — Structured test cases covering unit, API, and E2E flows.
- [** Requirements Traceability Matrix (RTM)**](docs/qa/RTM.md) — 100% forward & backward traceability from `REQ-01..REQ-08` to automated specs.
- [** Bug Report Issue Template**](.github/ISSUE_TEMPLATE/bug_report.md) — Standardized GitHub defect reporting template.

---

## Getting Started Locally

### Prerequisites
- **Node.js 22.5+ or 24+** (uses built-in `node:sqlite`)

### Installation & Running
```bash
# 1. Install dependencies
npm install

# 2. Start both Backend (http://localhost:4000) & Frontend Dev Server (http://localhost:5173)
npm run dev
```

- **Customer Portal:** `http://localhost:5173`
- **Shop Live Queue Dashboard:** `http://localhost:5173/?view=shop`

### Running the QA Test Suites
```bash
# Run all Unit + API/WebSocket Integration Tests (Vitest + Supertest)
npm test

# Run Unit Tests only
npm run test:unit

# Run API Integration Tests only
npm run test:api

# Build production bundle & run Playwright E2E Multi-Browser Tests
npx playwright install chromium
npm run test:e2e
```
