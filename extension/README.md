# Costco Receipt Explorer Sync Extension

One-click Manifest V3 browser extension for importing your Costco in-warehouse receipts into **Costco Receipt Explorer**. Works on Chrome, Edge, Firefox Desktop, and Firefox for Android.

## Privacy

- **100% local:** Your receipts are fetched directly from Costco using your active signed-in `costco.com` session inside your browser.
- **No external servers:** Compressed receipt data is passed to Costco Receipt Explorer via the URL hash fragment (`#import=...`), which browsers never send over the network.
- **Sensitive fields omitted:** Account identifiers such as membership numbers and displayed account numbers are intentionally excluded from the GraphQL query.
- **Minimal permissions:** Only requests `activeTab`, `scripting`, `https://www.costco.com/*`, and `https://ecom-api.costco.com/*`.

## Install in Chrome or Edge (Unpacked)

1. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `extension/` folder from this repository.
5. Sign in at [costco.com](https://www.costco.com/), click the extension icon, and choose **Sync My Receipts**.

## Install in Firefox Desktop (Temporary Add-on)

1. Open `about:debugging`.
2. Click **This Firefox** in the sidebar.
3. Click **Load Temporary Add-on…**.
4. Select `extension/manifest.json`.
5. Sign in at [costco.com](https://www.costco.com/), click the extension icon, and choose **Sync My Receipts**.

## Install in Firefox for Android

Firefox for Android only installs signed extensions:

1. Submit the packaged `.zip` (see below) to **Mozilla Add-ons (AMO)** as an unlisted or public extension to get it signed.
2. Install the signed add-on from AMO in Firefox for Android (or via a custom add-on collection in Firefox Nightly/Beta).
3. Sign in at `costco.com`, open the extensions menu, tap **Costco Receipt Explorer Sync**, and tap **Sync My Receipts**.

## Packaging a Store `.zip`

From the repository root, run:

```bash
npm run zip:extension
```

Upload the resulting archive to the Chrome Web Store, Microsoft Edge Add-ons, or Mozilla Add-ons (AMO).
