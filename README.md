# PMP Fashion online shop

Needs Node 22.13 or newer. There is nothing to install.

    npm start     # shop: http://localhost:3000   admin: http://localhost:3000/admin
    npm test

The admin password is created on first start and saved in `.env` as `ADMIN_PASSWORD`.

## Before opening
1. In **Admin > Products**, correct every price, size, name and description. The current ones are samples.
2. In **Admin > Delivery rates**, enter your courier's real rates.
3. Check the phone number and address in `lib/shop.js`.
4. Press **My prices and rates are right**. The preview notice comes off.

## Online payment (card and M-Pesa)
Without a key, orders are saved and the customer sends them on WhatsApp to arrange payment.
To take payment online, open a Paystack Kenya business account, then in `.env` set:

    PAYSTACK_SECRET_KEY=sk_...
    BASE_URL=https://your-domain

In the Paystack dashboard, set the webhook to `https://your-domain/api/paystack/webhook`. Try it with a test key first.

## Hosting
Use a host that runs Node and has a **persistent disk**. Everything (orders, products, uploaded photos) is in `data/`;
set `DATA_DIR` to the disk's path and back it up. Serve over HTTPS and set `TRUST_PROXY=1` if behind a proxy.

## The scroll story on the home page
Scenes (piece, words, colours) are listed in `SCENES` in `lib/views.js`; motion is in `public/story.js`.
Each scene uses a background-free photo in `public/cutouts/`. If you hide a piece or upload a new photo for it in
admin, its scene is left out until a matching cut-out is added.
# pmp_fashion
