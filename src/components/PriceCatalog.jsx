import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { fetchPricingCatalog } from '../services/api';

export default function PriceCatalog() {
  const [catalog, setCatalog] = useState(null);

  useEffect(() => {
    fetchPricingCatalog()
      .then(setCatalog)
      .catch(() => {});
  }, []);

  if (!catalog) {
    return <div className="card">Loading price rates...</div>;
  }

  const sizes = Object.keys(catalog.perPageRates);

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1>Print Shop Price List (LKR)</h1>
          <p>Transparent per-page printing, binding, and automatic bulk student discounts.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }} data-testid="price-catalog-table">
        <div className="card-title">Per-Page Printing Rates</div>
        <table className="price-table">
          <thead>
            <tr>
              <th>Paper Size</th>
              <th>B&W (Single-Sided)</th>
              <th>B&W (Double-Sided)</th>
              <th>Color (Single-Sided)</th>
              <th>Color (Double-Sided)</th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((size) => (
              <tr key={size}>
                <td>
                  <strong>{size}</strong>
                </td>
                <td>Rs. {catalog.perPageRates[size].bw.single.toFixed(2)}</td>
                <td>Rs. {catalog.perPageRates[size].bw.double.toFixed(2)}</td>
                <td>Rs. {catalog.perPageRates[size].color.single.toFixed(2)}</td>
                <td>Rs. {catalog.perPageRates[size].color.double.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="form-row">
        <div className="card">
          <div className="card-title">Binding & Finishing Add-Ons</div>
          <div className="receipt-line">
            <span>Corner Staple</span>
            <strong>Rs. {catalog.bindingRates.staple.pricePerCopy.toFixed(2)} / copy</strong>
          </div>
          <div className="receipt-line">
            <span>Spiral Ring Binding</span>
            <strong>Rs. {catalog.bindingRates.spiral.pricePerCopy.toFixed(2)} / copy</strong>
          </div>
          <div className="receipt-line">
            <span>Hard Cover Thesis Binding</span>
            <strong>Rs. {catalog.bindingRates.hard.pricePerCopy.toFixed(2)} / copy</strong>
          </div>
          <div className="receipt-line">
            <span>Laminated Protective Cover</span>
            <strong>Rs. {catalog.laminatedCoverPerCopy.toFixed(2)} / copy</strong>
          </div>
          <div className="receipt-line">
            <span>Urgent Express Priority Queue</span>
            <strong>Rs. {catalog.urgentFee.toFixed(2)} / order</strong>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <Sparkles size={18} style={{ color: '#34d399' }} />
            Automatic Bulk Discounts
          </div>
          <p style={{ fontSize: '0.9rem', color: '#cbd5e1', marginBottom: '0.9rem' }}>
            Discounts apply automatically to total printed pages (Pages × Copies):
          </p>
          <div className="receipt-line discount">
            <span>50 – 199 Total Pages</span>
            <strong>10% OFF Print Cost</strong>
          </div>
          <div className="receipt-line discount">
            <span>200+ Total Pages</span>
            <strong>15% OFF Print Cost</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
