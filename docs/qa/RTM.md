# Requirements Traceability Matrix (RTM)

Maps core business requirements of **PrintMate Order Hub** to corresponding test cases and automated test suites to guarantee **100% requirement test coverage**.

| Req ID | Requirement Description | Priority | Mapped Test Cases | Automated Spec File | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-01` | Customer can place printout orders with paper size, color, sides, pages, copies, binding, and notes | High | `TC-API-03`, `TC-E2E-03` | `tests/api/orders.api.test.js`, `tests/e2e/printshop.spec.js` | Passed |
| `REQ-02` | System displays transparent pricing table and live itemized LKR price breakdown with bulk discounts | High | `TC-UNIT-01..10`, `TC-API-01..02`, `TC-E2E-01` | `tests/unit/pricing.test.js`, `tests/e2e/printshop.spec.js` | Passed |
| `REQ-03` | Print shop receives an instant real-time notification when a new customer order arrives | High | `TC-API-03`, `TC-API-07`, `TC-E2E-03` | `tests/api/orders.api.test.js`, `tests/e2e/printshop.spec.js` | Passed |
| `REQ-04` | Shop owner can view prioritized order queue (Urgent first) and update order status (`accepted`, `printing`, `ready`, `completed`, `cancelled`) | High | `TC-API-06`, `TC-API-07`, `TC-API-08`, `TC-E2E-03` | `tests/api/orders.api.test.js`, `tests/e2e/printshop.spec.js` | Passed |
| `REQ-05` | Customer receives an instant completion notification and pickup banner when printout work is finished (`ready`) | High | `TC-API-07`, `TC-E2E-03` | `tests/api/orders.api.test.js`, `tests/e2e/printshop.spec.js` | Passed |
| `REQ-06` | System supports Browser Push Notifications (Service Worker + VAPID Web Push subscription) alongside live in-app alerts | Medium | `TC-API-09` | `tests/api/orders.api.test.js` | Passed |
| `REQ-07` | Customer can upload printable documents (PDF/DOCX/Images) and shop can download them from the queue | Medium | `TC-API-04` | `tests/api/orders.api.test.js` | Passed |
| `REQ-08` | System validates all customer inputs and rejects invalid quantities, phone numbers, or options with clear error messages | High | `TC-UNIT-11..13`, `TC-API-05`, `TC-API-08`, `TC-E2E-02` | `tests/unit/pricing.test.js`, `tests/api/orders.api.test.js`, `tests/e2e/printshop.spec.js` | Passed |
| `REQ-09` | React Native (Expo) Mobile App connects over Wi-Fi LAN to the live backend with 100% price parity and native mobile notifications | High | `TC-MOB-01..04`, `TC-API-10` | `tests/unit/mobile.test.js`, `tests/api/orders.api.test.js` | Passed |
