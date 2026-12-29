const { test, expect } = require('@playwright/test');

test.describe('PrintMate Hub — End-to-End UI & Real-Time Notification Flows', () => {
  test('TC-E2E-01: Live Price Calculator updates dynamically with paper options & 50+ page bulk discount', async ({
    page,
  }) => {
    await page.goto('/');

    // Default: A4, B&W, Single-sided, 10 pages, 1 copy => Rs. 150.00
    await expect(page.getByTestId('price-total')).toHaveText('Rs. 150.00');

    // Trigger 50-page 10% bulk discount boundary (50 * 15 = 750 - 75 = Rs. 675.00)
    await page.getByTestId('input-pages').fill('50');
    await expect(page.getByTestId('price-discount')).toContainText('10% Bulk Discount');
    await expect(page.getByTestId('price-total')).toHaveText('Rs. 675.00');

    // Switch to Color + Double-Sided (50 * 50 = 2500 - 10% (250) = 2250) + Spiral Binding (180) = Rs. 2430.00
    await page.getByTestId('btn-color-color').click();
    await page.getByTestId('btn-sided-double').click();
    await page.getByTestId('select-binding').selectOption('spiral');
    await expect(page.getByTestId('price-total')).toHaveText('Rs. 2430.00');

    // Check transparent price catalog tab
    await page.getByTestId('nav-prices').click();
    await expect(page.getByTestId('price-catalog-table')).toContainText('A4');
    await expect(page.getByTestId('price-catalog-table')).toContainText('A3');
    await expect(page.getByTestId('price-catalog-table')).toContainText('Legal');
  });

  test('TC-E2E-02: Form validation blocks submission with invalid/missing customer details', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('submit-order-btn').click();

    const errorBanner = page.getByTestId('order-form-error');
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText('customerName');
  });

  test('TC-E2E-03: Full Real-Time Customer -> Shop Notification -> Ready for Pickup Notification Flow', async ({
    browser,
  }) => {
    const shopContext = await browser.newContext();
    const customerContext = await browser.newContext();

    const shopPage = await shopContext.newPage();
    const customerPage = await customerContext.newPage();

    try {
      // 1. Shop opens live dashboard queue
      await shopPage.goto('/?view=shop');
      await expect(shopPage.locator('h1')).toContainText('Print Shop Live Queue');

      // 2. Customer fills and submits an Urgent Print Order
      await customerPage.goto('/');
      await customerPage.getByTestId('input-customer-name').fill('Matheesha Abeykoon');
      await customerPage.getByTestId('input-customer-phone').fill('0778889999');
      await customerPage.getByTestId('input-document-name').fill('QA_Internship_Portfolio.pdf');
      await customerPage.getByTestId('input-pages').fill('20');
      await customerPage.getByTestId('select-binding').selectOption('spiral');
      await customerPage.getByTestId('checkbox-urgent').check();
      await customerPage.getByTestId('input-notes').fill('Bind with transparent front cover');

      await customerPage.getByTestId('submit-order-btn').click();

      // 3. Customer sees order confirmation & navigates to Live Order Tracker
      const confirmBanner = customerPage.getByTestId('order-confirmation-banner');
      await expect(confirmBanner).toBeVisible();
      const bannerText = await confirmBanner.textContent();
      const orderCodeMatch = bannerText.match(/PM-\d+/);
      expect(orderCodeMatch).not.toBeNull();
      const orderCode = orderCodeMatch[0];

      await customerPage.getByTestId('goto-tracker-btn').click();
      await expect(
        customerPage.getByTestId(`customer-order-status-${orderCode}`)
      ).toContainText('Order Placed');

      // 4. Shop Dashboard receives live notification toast & order card WITHOUT page reload!
      await expect(shopPage.getByTestId('live-toast').first()).toContainText(orderCode);
      await expect(shopPage.getByTestId('unread-count')).toBeVisible();
      const shopCard = shopPage.getByTestId(`shop-order-card-${orderCode}`);
      await expect(shopCard).toBeVisible();
      await expect(shopCard).toContainText('URGENT EXPRESS');

      // 5. Shop clicks "Start Printing" -> Customer's live tracker updates automatically
      await shopPage.getByTestId(`btn-printing-${orderCode}`).click();
      await expect(
        customerPage.getByTestId(`customer-order-status-${orderCode}`)
      ).toContainText('Printing in Progress');

      // 6. Shop finishes work & clicks "Mark Ready (Notify Customer)"
      await shopPage.getByTestId(`btn-ready-${orderCode}`).click();

      // 7. Customer immediately gets live "Printout Ready for Pickup!" notification & banner!
      await expect(customerPage.getByTestId('ready-pickup-banner')).toBeVisible();
      await expect(
        customerPage.getByTestId(`customer-order-status-${orderCode}`)
      ).toContainText('Ready for Pickup');

      // Check Customer Notification Bell Drawer contains the completion notification
      await customerPage.getByTestId('notification-bell').click();
      await expect(customerPage.getByTestId('notification-drawer')).toContainText(
        `Printout Ready for Pickup! (${orderCode})`
      );
    } finally {
      await shopContext.close();
      await customerContext.close();
    }
  });
});
