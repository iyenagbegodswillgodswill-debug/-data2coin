# Data2Coin Additional Services Expansion — Review Register

Last reviewed: 2026-12-26

## Safety boundary

This work is additive only. Do not edit or replace existing customer pages, checkout, fulfilment, existing Edge Functions, admin-orders-dashboard, settings, or financial records. Any new customer service must use isolated code, isolated order records, and separate approval/fulfilment handling. No supplier purchase, voucher purchase, SMS send, wallet top-up, or other money movement without the owner's explicit approval. Catalogue checks below were read-only.

## Confirmed supplier catalogue results

### MTN — bundles catalogue

- Supplier requests succeeded (HTTP 200); all three networks returned successfully in the combined check.
- 113 product entries reported by the review page.
- Categories observed: Special Bundles, Data Bundles, Social Bundles, Midnight Bundles, Video Bundles.
- Individual MTN package rows (size, supplier price, product value/pack_id) were not included in the information supplied for this review. Do not invent or activate MTN product rows.

### Telecel — bundles catalogue

- Supplier request succeeded (HTTP 200).
- 31 product entries reported; 28 individual product rows were included in the supplied output. Three rows remain unaccounted for.
- Categories observed: No-Expiry Bundles, Data Bundles, Hour Bundles, Midnight Bundles.

| Category | Supplier value | Supplier price (GHS) | Size | Validity |
|---|---|---:|---|---|
| No-Expiry | DATANVSTRDLY | 0.50 | 22.29MB | Not stated |
| No-Expiry | DATANVDR1DLY | 1.00 | 50.14MB | Not stated |
| No-Expiry | DATANVCHTDLY | 2.00 | 111.43MB | Not stated |
| No-Expiry | DATANVDR5WLY | 5.00 | 557.15MB | Not stated |
| No-Expiry | DATANVDBDL1 | 10.00 | 891.44MB | Not stated |
| No-Expiry | DATANVDBDL2 | 20.00 | 1.71GB | Not stated |
| No-Expiry | DATANVDBDL3 | 50.00 | 4.56GB | Not stated |
| No-Expiry | DATANVDBDL4 | 100.00 | 10.27GB | Not stated |
| No-Expiry | DATANVDBDL5 | 200.00 | 34.2GB | Not stated |
| No-Expiry | DATANVDBDL6 | 300.00 | 102.7GB | Not stated |
| No-Expiry | DATANVDBDL7 | 400.00 | 259.3GB | Not stated |
| Data | DATABUNDBMXDLNR | 3.00 | 445.72MB | 1 day |
| Data | DATABUNDGAP1_NR | 5.00 | 780MB | 3 days |
| Data | DATABUND2MO_NR1 | 10.00 | 1GB | 15 days |
| Data | BDLBTBOSSUD1_NR | 10.00 | 1.14GB | 5 days |
| Data | DATABUND2MO_NR2 | 20.00 | 2.51GB | 30 days |
| Data | DATABUNDGAP4_NR | 20.00 | 2.62GB | 5 days |
| Data | BDLBTBOSSUD2_NR | 43.50 | 5.13GB | 15 days |
| Data | DATABUND2MO_NR3 | 50.00 | 6.27GB | 30 days |
| Data | DATABUND100NR | 100.00 | 13.12GB | 30 days |
| Data | DATABUNDJSTRENR | 200.00 | 39.93GB | 30 days |
| Data | DATABUNDJMAX_NR | 300.00 | 114.1GB | 30 days |
| Data | DATABUNDJBOptNR | 400.00 | 269.7GB | 30 days |
| Hour | BDLHRBOOST2 | 1.00 | 440MB | 1 hour (category description) |
| Hour | BDLHRBOOST3 | 2.00 | 1.1GB | 1 hour (category description) |
| Midnight | BDLDATABNIGHT2 | 2.00 | 3.85GB | 12am–5am (category description) |
| Midnight | BDLDATABNIGHT3 | 3.00 | 9.9GB | 12am–5am (category description) |

### AT — bundles catalogue

- Supplier request succeeded (HTTP 200).
- Four product families and 30 individual product rows were supplied.
- Categories: BigTime, Fuse, Sika Kokoo, XXL Family.

| Category | Supplier value | Supplier price (GHS) | Size / benefit | Validity |
|---|---|---:|---|---|
| BigTime | db_BigTime_Data_51MB_1GHC | 1 | 51MB | Not stated |
| BigTime | db_BigTime_Data_111MB_2GHC | 2 | 111MB | Not stated |
| BigTime | db_BigTime_Data_390MB_3GHC | 3 | 390MB | Not stated |
| BigTime | db_BigTime_Data_557MB_5GHC | 5 | 557MB | Not stated |
| BigTime | db_BigTime_Data_891MB_10GHC | 10 | 891MB | Not stated |
| BigTime | db_BigTime_Data_1.7GB_20GHC | 20 | 1.7GB | Not stated |
| BigTime | db_BigTime_Data_4.5GB_50GHC | 50 | 4.5GB | Not stated |
| BigTime | db_BigTime_Data_10GB_100GHC | 100 | 10GB | Not stated |
| BigTime | db_BigTime_Data_33.4GB_200GHC | 200 | 33.4GB | Not stated |
| BigTime | db_BigTime_Data_100.3GB_300GHC | 300 | 100.3GB | Not stated |
| BigTime | db_BigTime_Data_117GB_350GHC | 350 | 117GB | Not stated |
| BigTime | db_BigTime_Data_253.3GB_400GHC | 400 | 253.3GB | Not stated |
| Fuse | db_Fuse_Bundle2 | 2 | 26 mins + 40MB | No expiry (family description) |
| Fuse | db_Fuse_Bundle5 | 5 | 66 mins + 120MB | No expiry (family description) |
| Fuse | db_Fuse_Bundle10 | 10 | 138 mins + 260MB | No expiry (family description) |
| Fuse | db_Fuse_Bundle15 | 15 | 210 mins + 400MB | No expiry (family description) |
| Fuse | db_Fuse_Bundle20 | 20 | 280 mins + 500MB | No expiry (family description) |
| Fuse | db_Fuse_Bundle30 | 30 | 450 mins + 1GB | No expiry (family description) |
| Fuse | db_Fuse_Bundle50 | 50 | 600 mins + 2.4GB | No expiry (family description) |
| Sika Kokoo | db_Sika_Kokoo_3 | 3 | 446MB | 1 day |
| Sika Kokoo | db_Sika_Kokoo_5 | 5 | 780MB | 3 days |
| Sika Kokoo | db_Sika_Kokoo_6 | 6 | 1GB | 2 days |
| Sika Kokoo | db_Sika_Kokoo_10 | 10 | 1.1GB | 5 days |
| Sika Kokoo | db_Sika_Kokoo_11 | 11 | 1.2GB | 2 days |
| Sika Kokoo | db_Sika_Kokoo_15 | 15 | 2GB | 4 days |
| Sika Kokoo | db_Sika_Kokoo_20 | 20 | 2.5GB | 5 days |
| Sika Kokoo | db_Sika_Kokoo_50 | 50 | 6.1GB | 15 days |
| XXL Family | db_XXL_Family_Pack_12.8GB | 99 | 12.8GB | 30 days (family description) |
| XXL Family | db_XXL_Family_Pack_39GB | 200 | 39GB | 30 days (family description) |
| XXL Family | db_XXL_Family_Pack_130.4GB | 350 | 130.4GB | 30 days (family description) |

## Results Checker

Read-only supplier catalogue returned HTTP 200:
- WASSCE/NOVDEC (School & Private): supplier price GHS 18; active flag true; available_count 0.
- BECE (School & Private): supplier price GHS 18; active flag true; available_count 0.
- No voucher purchase was made. Active status is not proof of available stock. Keep both unavailable to customers until stock is confirmed.

## SMS

- Readiness check reported that a separate live SMS key is not configured.
- No messages were sent.
- Do not request or store credentials in chat. SMS must remain disabled until the owner configures the dedicated live SMS key and approved sender IDs are confirmed.

## USSD and Mashup

- KiNG FLEXY documentation describes shared shortcode *713*9939# and shop-branded USSD activation through Dashboard > Shop > USSD. USSD is a supplier dashboard/reseller feature, not a developer API endpoint.
- Mashup is visible through the supplier USSD menu, but a public developer API has not been confirmed. Do not represent it as an integrated Data2Coin product until KiNG FLEXY confirms a supported API or branded USSD setup.
- MTN AFA registration is explicitly out of scope and must not be added.

## Technical implementation findings

- Existing customer site is `index.html`; its current data shop uses the existing `kingflexy-packages` function and `start-live-data-payment` flow.
- Existing data checkout validates selected products against the Standard `/packages` catalogue and writes to `live_data_orders`.
- The additional Standard + Special catalogue uses the separate Commission Services `/bundles/catalog` endpoint. Its special offers can be identified by `pack_id`; this is a different product model from the current volume_gb package checkout.
- Do not pass the new bundle products into the existing checkout or reuse the existing order table/function without an isolated design. That could change or contaminate the working data flow.
- No edits were made to `index.html`, existing checkout, existing order records, existing Edge Functions, or current admin-order handling as part of this review.

## Work still required before customer launch

1. Capture the full MTN individual product rows and the three missing Telecel rows.
2. Obtain current existing Standard catalogue rows for all networks and compare by supplier product identity, not just displayed size/price.
3. Confirm the exact Commission Services purchase request and order-status response for standard and special bundles; use supplier test credentials only in an isolated test, never in live customer checkout.
4. Design separate pending-payment orders, admin approval, one-time supplier fulfilment, idempotent references, and read-only reconciliation for new bundle types. No supplier purchase may happen before verified payment and explicit admin approval.
5. Results Checker needs stock before sale; voucher fulfilment needs a separate approval-safe workflow.
6. SMS needs the dedicated live key and approved sender IDs; do not send test or customer messages without explicit approval.
7. Mashup/USSD requires supplier-side confirmation and shop activation details.

## Launch status

**Research only — not customer-launch ready.** No new bundle or voucher sales are enabled by this register. Existing Data2Coin customer services remain unchanged.


## Implementation progress — 26 December 2026

- Updated the separate `additional-services-admin.html` workspace (commit `056efdbb99b3b0b228da9a51bd626cd4c080a148`). No customer-facing page or checkout was edited.
- Added a read-only comparison action that calls the existing `kingflexy-packages` GET endpoint for the selected network. It does not modify that function or any customer order.
- Added a dedicated Results Checker renderer for the supplier's nested `data.data.types` response so voucher names, supplier price, stock and active status can be displayed as cards instead of an unreadable raw response.
- Confirmed from deployed function source that `kingflexy-packages` is GET/OPTIONS only and returns the current standard package catalogue; its current active version is 16. The new comparison is a read-only call to that existing endpoint.
- Re-fetched the updated admin page from GitHub and confirmed both new UI paths are present. The live authenticated page still needs a browser-side run to verify the rendered data.
- Current Results Checker supplier response remains: WASSCE/NOVDEC and BECE each show GHS 18 supplier price but `available_count=0`. Do not list either for sale until stock is confirmed.
