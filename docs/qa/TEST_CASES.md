# Test Cases Specification — PrintMate Order Hub

This document catalogs the functional, boundary, negative, API, and End-to-End UI test cases executed against **PrintMate Order Hub**.

---

## 1. Unit Test Cases — Pricing & Discount Engine (`tests/unit/pricing.test.js`)

| Test Case ID | Technique | Test Scenario | Input Data | Expected Result | Automated |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `TC-UNIT-01` | EP | Standard A4 B&W single-sided print | `A4, bw, single, 10p x 1c` | Rate `Rs. 15`, Total `Rs. 150.00` | Yes |
| `TC-UNIT-02` | EP | A4 Color double-sided + Spiral + Laminated | `A4, color, double, 10p x 2c, spiral, laminated` | Print `Rs. 1000` + Bind `Rs. 360` + Lam `Rs. 240` = `Rs. 1600.00` | Yes |
| `TC-UNIT-03` | EP | A3 Color single-sided + Hard Bind + Urgent | `A3, color, single, 5p x 1c, hard, urgent` | Print `Rs. 600` + Bind `Rs. 650` + Urgent `Rs. 150` = `Rs. 1400.00` | Yes |
| `TC-UNIT-04` | EP | Legal B&W double-sided + Staple | `Legal, bw, double, 12p x 3c, staple` | Print `Rs. 576` + Staple `Rs. 30` = `Rs. 606.00` | Yes |
| `TC-UNIT-05` | BVA | Below Tier-1 Bulk Discount (`49` pages) | `A4, bw, single, 49p x 1c` | `0%` discount, Total `Rs. 735.00` | Yes |
| `TC-UNIT-06` | BVA | Exact Tier-1 Bulk Discount boundary (`50` pages) | `A4, bw, single, 50p x 1c` | `10%` discount (`-Rs. 75`), Total `Rs. 675.00` | Yes |
| `TC-UNIT-07` | BVA | Multi-copy Tier-1 boundary (`25p x 2c = 50`) | `A4, bw, single, 25p x 2c` | `10%` discount applied, Total `Rs. 675.00` | Yes |
| `TC-UNIT-08` | BVA | Upper bound of Tier-1 (`199` pages) | `A4, bw, single, 199p x 1c` | `10%` discount rate (`0.10`) | Yes |
| `TC-UNIT-09` | BVA | Exact Tier-2 Bulk Discount boundary (`200` pages) | `A4, bw, single, 100p x 2c` | `15%` discount (`-Rs. 450`), Total `Rs. 2550.00` | Yes |
| `TC-UNIT-10` | BVA | Min (`1p, 1c`) and Max (`5000p`, `1000c`) limits | `1p x 1c`, `5000p x 1c`, `1p x 1000c` | Validated and calculated without overflow | Yes |
| `TC-UNIT-11` | Negative | Invalid page counts (`0`, `-3`, `4.5`, `5001`) | `pages: 0 / -3 / 4.5 / 5001` | Throws `400` validation error | Yes |
| `TC-UNIT-12` | Negative | Invalid copy counts (`0`, `1001`) | `copies: 0 / 1001` | Throws `400` validation error | Yes |
| `TC-UNIT-13` | Negative | Unsupported enum options | `paperSize: B5`, `colorMode: grayscale` | Throws descriptive `400` validation error | Yes |
| `TC-UNIT-14` | Contract | Catalog exposes `A4`, `A3`, `Legal` rate tables | `PRICING_CATALOG` | Keys match `['A4', 'A3', 'Legal']` | Yes |

---

## 2. API & Real-Time WebSocket Integration Test Cases (`tests/api/orders.api.test.js`)

| Test Case ID | Endpoint / Channel | Test Scenario | Expected HTTP / Event Behavior | Automated |
| :--- | :--- | :--- | :--- | :---: |
| `TC-API-01` | `GET /api/health`, `GET /api/pricing` | Health check and LKR rate catalog retrieval | HTTP `200`, `status: "ok"`, `currency: "LKR"` | Yes |
| `TC-API-02` | `POST /api/pricing/calculate` | Live quote calculation & invalid input handling | HTTP `200` (`totalPrice: 620`) & HTTP `400` on negative pages | Yes |
| `TC-API-03` | `POST /api/orders`, `GET /api/notifications` | Order creation generates `PM-1001` and persists shop notification | HTTP `201`, shop notification stored in SQLite | Yes |
| `TC-API-04` | `POST /api/orders` (Multipart), `GET /api/orders/:id/file` | PDF document upload & shop file download verification | HTTP `201` (`hasUploadedFile: true`), HTTP `200` matching binary stream | Yes |
| `TC-API-05` | `POST /api/orders` | Rejects malformed phone, 1-char name, empty document | HTTP `400` with `details` error list | Yes |
| `TC-API-06` | `GET /api/orders` | Urgent express orders appear at the top of shop queue | HTTP `200`, `orders[0].urgent === true` | Yes |
| `TC-API-07` | Socket.io `notification:new` + `PATCH /api/orders/:id/status` | Shop socket receives instant new-order alert; Customer socket receives instant `order_ready` alert | Real-time events delivered in < 100 ms | Yes |
| `TC-API-08` | `PATCH /api/orders/:id/status` | Rejects unknown status string & non-existent order ID | HTTP `400` for invalid status, HTTP `404` for unknown ID | Yes |
| `TC-API-09` | `GET /api/push/vapid-public-key`, `POST /api/push/subscribe` | Browser Web Push VAPID key & subscription registration | HTTP `200` public key, HTTP `201` subscription saved | Yes |
| `TC-API-10` | `POST /api/push/expo-token` | React Native Mobile `ExponentPushToken` validation & storage | HTTP `201` on valid token, HTTP `400` on invalid token | Yes |

---

## 3. End-to-End Browser UI Test Cases (`tests/e2e/printshop.spec.js`)

| Test Case ID | User Journey | Verification Points | Automated |
| :--- | :--- | :--- | :---: |
| `TC-E2E-01` | Customer explores live pricing, triggers 50-page bulk discount, switches Color/Duplex/Spiral, and checks Price List tab | `Rs. 150.00` -> `Rs. 675.00` (`10% Bulk Discount`) -> `Rs. 2430.00`; Price table displays `A4`, `A3`, `Legal` | Yes |
| `TC-E2E-02` | Customer submits blank order form (Negative UI validation) | Error alert banner displays validation message; order is blocked | Yes |
| `TC-E2E-03` | Dual-browser real-time flow: Customer places Urgent Order -> Shop receives live toast & badge -> Shop clicks *Start Printing* -> Shop clicks *Mark Ready* -> Customer receives live *Printout Ready for Pickup!* banner & notification bell alert | Zero manual reloads required in either Customer or Shop browser session | Yes |

---

## 4. React Native (Expo) Mobile Cross-Platform Test Cases (`tests/unit/mobile.test.js`)

| Test Case ID | Focus Area | Test Scenario | Expected Result | Automated |
| :--- | :--- | :--- | :--- | :---: |
| `TC-MOB-01` | Price Parity | Compare Mobile `calculateMobilePrintPrice` vs Backend `calculatePrintPrice` across all sizes, discounts, and add-ons | 100% identical `totalPrice`, `discountAmount`, and breakdown values | Yes |
| `TC-MOB-02` | Catalog Sync | Mobile catalog currency & paper sizes match backend catalog | `LKR` currency & `['A4', 'A3', 'Legal']` | Yes |
| `TC-MOB-03` | Wi-Fi LAN Discovery | Physical phone running Expo Go resolves PC Wi-Fi IP from `hostUri` | `192.168.1.45:8081` -> `http://192.168.1.45:4000` | Yes |
| `TC-MOB-04` | Emulator Fallback | Fallback host resolution for Android Emulator & iOS Simulator | `http://10.0.2.2:4000` (Android) & `http://localhost:4000` (iOS) | Yes |
