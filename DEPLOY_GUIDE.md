# Pop Café POS — 5-Minute Hosting & 2-Phone Sync Guide

## Step 1: Put the App Online (Free, 1 Minute)
The easiest way without installing anything:
1. Open **[Netlify Drop](https://app.netlify.com/drop)** in your browser.
2. Drag and drop this entire `Pop cafe` folder (`index.html`, `styles.css`, `app.js`, `menu.js`) onto the page.
3. Netlify will give you a live `https://....netlify.app` link immediately!

*(Alternative: Push this folder to a GitHub repo and enable **GitHub Pages** in Settings → Pages.)*

---

## Step 2: Enable Real-Time 2-Phone Sync (Free, 3 Minutes)
So **Shivam** and **Tulsi** see every bill live on both phones:

1. Go to **[Firebase Console](https://console.firebase.google.com/)** → **Add Project** (name it `pop-cafe-pos`).
2. In the left sidebar, click **Build → Firestore Database → Create database**:
   - Choose **StarPop cafet in test mode** (for tomorrow's stall) and click **Create**.
3. Click the **⚙️ Project Settings** gear icon → scroll to **Your apps** → click the **`</>` (Web)** icon → register app `Pop Cafe` → copy the `firebaseConfig` object.
   - Make sure the keys and values are valid JSON with double quotes, like:
     ```json
     {
       "apiKey": "AIzaSy...",
       "authDomain": "pop-cafe-pos.firebaseapp.com",
       "projectId": "pop-cafe-pos",
       "storageBucket": "pop-cafe-pos.appspot.com",
       "messagingSenderId": "123456789",
       "appId": "1:123456789:web:abcdef"
     }
     ```
4. Open your live `netlify.app` link on **Shivam's phone**:
   - Go to **📊 Accounts & Sync** → paste the JSON into **Firebase Config JSON** → tap **Connect & Sync**.
   - Tap **🔗 Copy Phone Link** and send that link to **Tulsi** on WhatsApp!
5. When **Tulsi** opens that link on her phone:
   - Her phone auto-connects to the same stall!
   - She just taps **Tulsi** at the top right, and Shivam keeps **Shivam** selected.

---

## Step 3: At the Stall Tomorrow
- **Taking an order:** Tap drinks → tap **Checkout →** → pick **Cash**, **GPay / Online**, or **Split** (use **50 / 50 Half** or enter custom amounts) → tap **Confirm Bill**.
- **Combos are automatic:** Adding 2 Classic Cappuccinos, or 3 Frappés, or Mix Pairs automatically applies the highest discount in the cart.
- **End of day:** Go to **📊 Accounts & Sync** to see total Cash in Hand, total GPay/Online, per-staff totals, cups sold per drink, and tap **⬇ Export CSV** to download the full accounting sheet.
