# Security Specification — Palash Ayurveda

## 1. Data Invariants
1. **Identity Integrity**: User accounts (`/users/{userId}`), private profiles (`/users/{userId}/private/info`), orders (`/orders/{orderId}`), and reviews (`/reviews/{reviewId}`) must bind ownership (`uid` / `userId`) strictly to `request.auth.uid`.
2. **Privilege Isolation**: Customers cannot self-assign `role: 'admin'` on `/users/{userId}` creation or escalate `role` on update. Admin privileges are anchored exclusively to verified email `bharatisubrato@gmail.com` (`email_verified == true`) or `/admins/{request.auth.uid}`.
3. **PII Isolation**: Customer `email`, `phone`, and `addresses` live in `/users/{userId}/private/info`, readable and writable only by the owner or an admin. Orders and Contact Inquiries containing customer contact details are strictly restricted to owner/admin reads.
4. **Coupon Scraping Prevention**: `/coupons/{couponId}` forbids `allow list` for non-admins; customers can only `get` a specific coupon document by knowing its exact uppercase code.
5. **Relational & Temporal Integrity**: Reviews require an existing parent `/products/{productId}` document. Every `createdAt` and `updatedAt` timestamp must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Self-Admin Registration**: `POST /users/{uid}` with `{ role: "admin" }` by a regular signed-in customer -> `PERMISSION_DENIED`.
2. **Role Escalation Update**: `PATCH /users/{uid}` changing `role` from `"customer"` to `"admin"` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Order**: `POST /orders/{id}` with all valid fields plus `isGiftFree: true` -> `PERMISSION_DENIED`.
4. **Spoofed Order Owner**: `POST /orders/{id}` with `userId: "other_uid"` -> `PERMISSION_DENIED`.
5. **Unverified Email Spoofing**: Request with `email: "bharatisubrato@gmail.com"` and `email_verified: false` attempting admin write on `/products/{id}` -> `PERMISSION_DENIED`.
6. **PII Cross-User Read**: Signed-in user A reading `/users/userB/private/info` -> `PERMISSION_DENIED`.
7. **Order Scraping Query**: Non-admin running `list` query on `/orders` without `userId == request.auth.uid` -> `PERMISSION_DENIED`.
8. **Coupon Enumeration**: Non-admin running `list` query on `/coupons` -> `PERMISSION_DENIED`.
9. **Product Price Tampering**: Non-admin updating `price: 1` on `/products/{id}` -> `PERMISSION_DENIED`.
10. **Stock Inflation**: Non-admin updating `stock: 9999` (increasing stock) on `/products/{id}` -> `PERMISSION_DENIED`.
11. **Terminal Order Mutation**: Customer attempting to cancel an already `delivered` order -> `PERMISSION_DENIED`.
12. **ID Poisoning**: Document creation with a 300-character or special-character document ID -> `PERMISSION_DENIED`.
