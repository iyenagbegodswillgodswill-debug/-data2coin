# Data2Coin — KiNG FLEXY Service Integration Map

Updated: 26 December 2026

This document records the currently published KiNG FLEXY developer capabilities and the integration rules for Data2Coin. It is an implementation map, not a claim that every service is live.

## Product and API matrix

| Service | KiNG FLEXY endpoint(s) | Credential | Data2Coin integration status |
|---|---|---|---|
| Standard data bundles | GET `/packages`; POST `/data/purchase`; GET `/orders/{reference}` | `KINGFLEXY_API_KEY` (`kf_live_`) | Existing checkout and supplier flow; source must remain synced with deployed function |
| Standard bundles | GET `/bundles/catalog`; POST `/bundles/purchase`; GET `/bundles/orders/{reference}` | `KINGFLEXY_COMMISSION_API_KEY` (`kf_cs_live_`) | Not yet integrated into customer checkout |
| Special bundles (including midnight where listed) | Same Standard Bundles API; use catalogue `pack_id` | `KINGFLEXY_COMMISSION_API_KEY` | Not yet integrated; only show packages returned by the live catalogue |
| Airtime | POST `/airtime/purchase`; GET `/airtime/orders/{reference}` | `KINGFLEXY_COMMISSION_API_KEY` | Manual MoMo checkout exists; supplier fulfilment and status path require end-to-end verification |
| Utility bills | GET `/utilities/billers`; GET `/utilities/lookup`; POST `/utilities/pay`; GET `/utilities/orders/{reference}` | `KINGFLEXY_COMMISSION_API_KEY` | Biller catalogue and account lookup functions exist; checkout exists but fulfilment path and end-to-end readiness remain gated |
| Results checker vouchers | GET `/resultschecker/types`; POST `/resultschecker/purchase`; GET `/resultschecker/orders/{reference}` | `KINGFLEXY_API_KEY` (`kf_live_`) | Not yet integrated |
| MTN AFA registration | POST `/afa/register`; GET `/afa/orders/{reference}` | `KINGFLEXY_API_KEY` (`kf_live_`) | Not yet integrated; handle Ghana Card data as highly sensitive and keep it out of logs |
| SMS | POST `/sms/send`; GET `/sms/senders`; GET `/sms/messages/{id}`; GET `/sms/balance` | Separate `kf_sms_live_` key | Not integrated; account key not yet confirmed/configured |
| Shared USSD | KiNG FLEXY shared shortcode `*713*9939#` | Supplier dashboard feature | Supplier-hosted channel, not a Data2Coin API endpoint |
| Branded USSD | Activate under KiNG FLEXY Dashboard > Shop > USSD | Supplier dashboard feature | Requires activation by the shop owner; not an API integration |
| Mashup | Available through KiNG FLEXY USSD menu | Supplier-hosted USSD | No public developer API endpoint found; do not invent one |
| Bulk data purchase | POST `/data/bulk` (up to 100 purchases) | `KINGFLEXY_API_KEY` | Not a customer-facing feature; only consider for a deliberate bulk workflow |

Base URL: `https://api.kingflexygh.com/api/v2`. KiNG FLEXY documentation says keys are sent raw in the `Authorization` header.

## Data2Coin operating rules

1. Keep customer checkout consistent: unique order/reference, MoMo to Haruna Sambiani (055 389 7766), exact customer total, and clear pending-payment status.
2. Keep the permanent 5% retail markup private; never expose supplier cost or commission wallet details to customers.
3. No supplier purchase before authoritative payment verification and explicit administrator approval.
4. No AI approval or autonomous money movement. Refunds, supplier purchases, wallet top-ups, and other money commitments require the user's explicit approval.
5. Use stable idempotent supplier references. If a POST outcome is ambiguous, check the existing reference read-only; never blindly repeat a purchase.
6. Only mark delivered on explicit supplier confirmation or a clearly recorded administrator confirmation. Keep the evidence source clear.
7. Do not expose test/sandbox credentials or test orders in customer checkout.
8. Do not expose supplier wallet top-up endpoints as customer products or automatically top up supplier wallets.
9. Do not enable a new product until its catalogue, server-side price, payment record, manual approval, supplier fulfilment, status lookup, and admin dashboard path are complete and tested.

## Current blockers discovered during this review

- The global `data2coin_ai_settings.sales_paused` flag is ON. Its reason is an unresolved paid order requiring reconciliation. Checkout must remain blocked until that issue is safely reconciled.
- The unresolved historical data order `D2C-NCFBY` is paid and `refund_required` / `manual_review`. It must be reconciled before sales are resumed. The old TEST MODE records remain unpaid and must not be treated as live orders.
- The admin dashboard Edge Function currently filters the active order feed to one retained order. New product orders must not be hidden by that filter when their dashboard integration is added.
- GitHub's data checkout source was stale and still contained a TEST MODE response while Supabase had deployed live manual-MoMo v25. This source has now been synchronized. Airtime checkout source has also been synchronized to deployed v17.
- Airtime status lookup currently references a different environment-variable name from the unified manual-fulfilment function. Align it to the Commission Services live key before relying on automated status checks.
- The repository does not yet contain all deployed Supabase Edge Function sources. Keep source control and deployed versions aligned before broad changes.

## Implementation order

1. Reconcile existing paid/refund-required history and restore the admin order feed without deleting financial records.
2. Align existing data, airtime, and utility order/payment/fulfilment/status handling and verify the live MoMo workflow.
3. Add Standard Bundles and Special Bundles catalogue + checkout using `pack_id` and Commission Services credential.
4. Add Results Checker catalogue + checkout + secure voucher delivery/retrieval.
5. Add MTN AFA registration with explicit customer consent, protected Ghana Card handling, and manual payment approval.
6. Add SMS only after the separate SMS live credential, sender ID and credit balance are confirmed; require explicit approval for paid sends.
7. Add branded USSD after account activation. Mashup remains available through supplier USSD unless KiNG FLEXY publishes a supported API.
8. Run controlled end-to-end tests while sales remain paused; only then consider enabling each service.

## Official KiNG FLEXY documentation

- Data Bundles: https://kingflexygh.com/developers/data-bundles
- Standard and Special Bundles: https://kingflexygh.com/developers/standard-bundles
- Airtime: https://kingflexygh.com/developers/airtime
- Utility Bills: https://kingflexygh.com/developers/utility-bills
- Results Checker: https://kingflexygh.com/developers/results-checker
- MTN AFA: https://kingflexygh.com/developers/afa-registration
- SMS: https://kingflexygh.com/developers/sms
- USSD: https://kingflexygh.com/developers/ussd
