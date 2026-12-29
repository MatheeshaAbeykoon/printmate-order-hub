# QA Test Plan — PrintMate Order Hub

**Project:** PrintMate Order Hub (Full-Stack Print Shop Order & Real-Time Notification System)  
**Prepared By:** Matheesha Abeykoon  
**Version:** 1.0  
**Standards Alignment:** ISTQB / IEEE 829 Test Documentation Structure  

---

## 1. Test Objectives

1. Verify that customers can configure printout specifications, view **100% accurate live LKR pricing** (including automatic bulk discounts and finishing add-ons), upload files, and place orders.
2. Verify **bi-directional real-time notifications** (WebSockets via Socket.io + Browser Push Notifications):
   - Shop receives an immediate alert when a customer submits an order.
   - Customer receives an immediate alert when the shop marks the printout **Ready for Pickup**.
3. Validate **API input sanitization, boundary limits, and error handling** across all REST endpoints.
4. Enforce continuous regression quality via an automated **GitHub Actions CI pipeline** running Unit, API, and End-to-End browser tests on every push and Pull Request.

---

## 2. Scope of Testing

### In Scope
- **Pricing Engine (`server/pricing.js`):** Per-page rates (`A4`, `A3`, `Legal`), color modes (`bw`, `color`), duplex (`single`, `double`), finishing (`none`, `staple`, `spiral`, `hard`), laminated covers, urgent express fee, and bulk discount tiers (`50+` and `200+` total pages).
- **REST API & Persistence (`server/app.js`, `server/db.js`):** Order creation (JSON + `multipart/form-data` file upload), order retrieval/filtering, status state transitions, notification persistence, and VAPID Web Push subscription storage.
- **Real-Time Events:** Socket.io room routing (`role:shop` and `customer:<phone>`).
- **Frontend UI (`src/`):** Live price calculator reactivity, form validation feedback, customer live order tracker, and shop queue dashboard.

### Out of Scope
- Third-party payment gateway settlement (orders are billed at counter upon pickup).
- Multi-branch shop tenancy.

---

## 3. Test Strategy & Test Pyramid

| Test Layer | Framework / Tool | Target | Count | Execution Time |
| :--- | :--- | :--- | :---: | :---: |
| **Unit & Mobile Parity Testing** | Vitest | LKR pricing formulas, discount boundaries, Mobile vs Backend price parity, Expo LAN host resolver | 18 | < 60 ms |
| **API & Socket Integration** | Vitest + Supertest + `socket.io-client` | Express routes, in-memory SQLite persistence, file upload/download, Web Push & Expo Push tokens, live WebSocket events | 10 | < 500 ms |
| **Mobile Metro Bundle Gate** | Expo CLI (`expo export`) | Full React Native Android JS bundle & native module resolution check | 1 | ~10 s |
| **End-to-End (E2E) UI** | Playwright (Chromium) | Multi-browser Customer <-> Shop real-time order & pickup notification workflow | 3 | ~8 s |

### Applied Test Design Techniques (ISTQB)
1. **Equivalence Partitioning (EP):** Valid combinations across Paper Sizes (`A4`, `A3`, `Legal`), Color Modes, Duplexing, and Binding options.
2. **Boundary Value Analysis (BVA):**
   - Bulk Discount Tier 1 boundary: `49` pages (0% off) vs `50` pages (10% off).
   - Bulk Discount Tier 2 boundary: `199` pages (10% off) vs `200` pages (15% off).
   - Input limits: `pages` (`0`, `1`, `5000`, `5001`) and `copies` (`0`, `1`, `1000`, `1001`).
3. **State Transition Testing:** Order status progression (`pending` -> `accepted` -> `printing` -> `ready` -> `completed` / `cancelled`).
4. **Negative Testing & Error Guessing:** Malformed phone numbers, blank names, decimal page counts, invalid enum values, and non-existent order IDs.

---

## 4. Test Environment

- **Runtime:** Node.js v24.x (Built-in `node:sqlite` engine)
- **Frontend Bundler:** Vite 6 + React 19
- **Browser Engine:** Headless Chromium via `@playwright/test`
- **CI Environment:** GitHub Actions `ubuntu-latest` runner

---

## 5. Entry & Exit Criteria

### Entry Criteria
- Production frontend build (`npm run build`) completes with zero compilation errors.
- Test database initializes cleanly using isolated `:memory:` SQLite instances.

### Exit Criteria (Definition of Done)
- **100% pass rate** across all Unit, API Integration, and Playwright E2E test suites.
- Zero open **Critical** or **High** severity defects.
- Green CI status check on GitHub Pull Request prior to merging into `main`.

---

## 6. Defect Severity & Priority Classification

| Severity | Definition | Example |
| :--- | :--- | :--- |
| **S1 - Critical** | Core order submission or price calculation broken; data loss | Customer billed wrong total or order fails to save |
| **S2 - Major** | Real-time notifications fail to deliver without manual reload | Customer does not receive "Ready for Pickup" alert |
| **S3 - Minor** | Secondary UI filter or non-blocking layout issue | Filter pill count slightly misaligned on small screen |
| **S4 - Trivial** | Cosmetic typo or spacing discrepancy | Minor label capitalization |
