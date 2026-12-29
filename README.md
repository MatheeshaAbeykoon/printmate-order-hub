# PrintMate Order Hub (Web + React Native Mobile + QA Suite)

[![QA Automation & CI Pipeline](https://github.com/MatheeshaAbeykoon/printmate-order-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/MatheeshaAbeykoon/printmate-order-hub/actions/workflows/ci.yml)

A cross-platform **Print Shop Order, Live Pricing, and Real-Time Notification System** featuring:
1. **React Native (Expo) Mobile App (`mobile/`)** — For Customers & Shop Owners on Android & iOS via **Expo Go**.
2. **React + Vite Web Application (`src/`)** — Responsive Web Customer Order Portal & Shop Owner Desktop Queue Dashboard.
3. **Node.js + Express + SQLite + Socket.io Real-Time Backend (`server/`)** — Live WebSocket order syncing across Mobile + Web, Browser VAPID Web Push, and Mobile Expo Push Notifications.
4. **End-to-End QA Engineering Portfolio (`tests/`, `docs/qa/`)** — **31 Automated Tests** across Unit (Vitest), Cross-Platform Mobile Parity, API/WebSocket Integration (Supertest), and Multi-Browser E2E UI Automation (Playwright) wired into **GitHub Actions CI**.

---

## System Architecture (Mobile + Web Live Sync)

```mermaid
flowchart LR
    M["React Native Mobile App (Expo Go)"] -- "REST + Socket.io (Wi-Fi LAN)" --> API["Express API (Node 24)"]
    W["Customer Web Portal (React)"] -- "POST /api/orders (Multipart)" --> API
    API -- "LKR Quote & Bulk Discounts" --> PE["Pricing Engine (EP/BVA Tested)"]
    API -- "Persist Orders & Alerts" --> DB[("SQLite (node:sqlite)")]
    API -- "Live Order Alert (role:shop)" --> S["Shop Dashboard (Web & Mobile)"]
    S -- "Mark Ready for Pickup" --> API
    API -- "Socket.io + Web Push + Expo Push" --> M
    API -- "Socket.io + Browser Push" --> W
```

---

## Key Features

- **Cross-Platform Ordering (Mobile & Web):** Pick PDF/Word/Image files directly from phone storage (`expo-document-picker`) or PC browser, configure paper size (`A4`, `A3`, `Legal`), color (`B&W` / `Full Color`), duplex (`Single` / `Double`), binding (`Staple`, `Spiral`, `Hard Cover`), laminated cover, and `Urgent Express` priority.
- **Transparent Live Price Breakdown (LKR):** Real-time itemized quote calculation with automatic student bulk discounts (**10% off** at `50+` pages, **15% off** at `200+` pages) and a dedicated **Prices** catalog tab.
- **Instant Shop Notifications:** When a customer submits an order from the Mobile App or Web Portal, the Shop Queue immediately receives a live toast, unread badge, audio chime, and Push Notification — with urgent orders prioritized at the top.
- **Instant "Printout Ready for Pickup!" Customer Alert:** When the shop taps **Mark Ready**, the customer's Mobile App and Web Tracker update live without refreshing and fire a native push notification.

---

## QA Engineering & Test Automation (`31 Automated Tests`)

- **Pricing & Cross-Platform Mobile Unit Tests (`tests/unit/` — 18 tests):**
  - *Equivalence Partitioning (EP)* & *Boundary Value Analysis (BVA)* (`49 vs 50` and `199 vs 200` bulk discount tiers; `1..5000` page boundaries).
  - *Cross-Platform Price Parity (`tests/unit/mobile.test.js`)* guaranteeing the React Native mobile calculator matches the backend billing engine 100%, plus Expo Go LAN IP auto-discovery tests.
- **API & Real-Time WebSocket Integration Tests (`tests/api/orders.api.test.js` — 10 tests):**
  - Isolated `:memory:` SQLite testing with **Supertest** & **Socket.io Client**, multipart file upload/download, urgent queue sorting, Web Push VAPID & Mobile `ExponentPushToken` validation, and live Socket.io event verification.
- **Playwright Multi-Browser E2E Automation (`tests/e2e/printshop.spec.js` — 3 tests):**
  - Simulates Customer and Shop Owner in separate concurrent browser contexts verifying real-time notifications from order placement to *Ready for Pickup*.
- **Formal QA Documentation (`docs/qa/`):**
  - [QA Test Plan](docs/qa/TEST_PLAN.md) • [Test Cases Specification](docs/qa/TEST_CASES.md) • [Requirements Traceability Matrix (RTM)](docs/qa/RTM.md) • [Bug Report Template](.github/ISSUE_TEMPLATE/bug_report.md)

---

## Running Locally (Backend + Web + Expo Mobile App)

### 1. Start Backend + Web Portal
```bash
npm install
npm run dev
```
- **Web Customer Portal:** `http://localhost:5173`
- **Web Shop Live Queue:** `http://localhost:5173/?view=shop`
- **Backend API & Socket Server:** `http://0.0.0.0:4000` (prints your PC's Wi-Fi LAN IP, e.g. `http://192.168.1.x:4000`)

### 2. Run React Native Mobile App on Your Phone (Expo Go)
```bash
cd mobile
npm install
npx expo start
```
1. Install **Expo Go** from Google Play Store or Apple App Store.
2. Connect your phone and PC to the **same Wi-Fi network**.
3. Scan the QR code shown in the terminal — the mobile app automatically detects your PC's Wi-Fi IP (`:4000`) and connects live to the PrintMate server! (You can also tap the connection pill at the top of the mobile app to adjust the server URL anytime.)

### 3. Run Automated QA Suites
```bash
npm test          # Run all 28 Unit, Mobile Parity & API/Socket Integration Tests
npm run test:e2e  # Build & run 3 Playwright Multi-Browser E2E Tests
```
