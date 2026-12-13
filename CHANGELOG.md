# Nasim’s Release History & Rollback Guide

Every production deployment to **https://nasims.ca** is tracked with an annotated Git tag (`vX.Y.Z`) so you can roll back cleanly at any time.

## Quick Rollback Commands

- **Instant Vercel Rollback (10 seconds, zero rebuild):**
  In Vercel Dashboard → Project `nasims` → **Deployments** → select the previous `READY` deployment → **Instant Rollback**.
- **Git Code Rollback to any tagged release:**
  ```powershell
  git tag -l -n1
  git checkout -b rollback-to-v1.0.0 v1.0.0
  npx vercel deploy --prod --yes
  ```

---

## Releases

### `v1.0.0` — 2026-12-13 (Initial Production Launch + Multi-Week Calendar & Cloud DB)
- **Storefront (`https://nasims.ca`):** `Plus Jakarta Sans` + `Inter` typography, 24-hour weekly drop window (Thu 12:00 PM – Fri 12:00 PM MST), Saturday afternoon pickup starting `12:30 PM`, 1-tap menu cards with inline `Beef / Chicken / Beef & Chicken` selector, clearly defined NW Calgary VIP Express Pickup (5-car cap), 15-minute early-access VIP waitlist (Thu 11:45 AM), Square Canada checkout adapter + 5% AB GST.
- **Security:** `/admin` hidden from public storefront and locked behind `HttpOnly` HMAC-SHA256 signed session cookie (`vmnasims@gmail.com`).
- **Persistence & `/admin`:** Private Vercel Blob (`nasims-data`, S3-backed) multi-week drop store, immutable weekly archives (`nasims/archives/<drop_id>.json`), 6-tab bird's-eye dashboard (`Overview`, `Calendar & Drops`, `Orders`, `Menu`, `Kitchen & Routes`, `Customers & Backup`), CSV export, and JSON backup/restore.
