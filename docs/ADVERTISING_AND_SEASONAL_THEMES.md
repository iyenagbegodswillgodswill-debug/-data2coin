# Data2Coin advertising and seasonal themes

Implemented 19 December 2026.

## Customer homepage
- Reads only Active advertisements whose start/end schedule is valid.
- Displays one rotating sponsored banner at a time.
- Supports image and muted looping MP4/WebM video.
- Honors reduced-motion preferences and the browser's Save-Data preference.
- Shows advertiser attribution for third-party campaigns.

## Admin
- Create, edit, pause, activate and delete campaigns.
- Upload an image (up to 5 MB) or video (up to 15 MB).
- Set advertiser, secure destination URL, placement and campaign schedule.
- Campaigns are not publicly shown while Draft, Approved, Paused or Ended.
- Confirm third-party advertiser payment separately before activating a paid campaign.

## Seasonal appearance
- Automatic mode uses the Africa/Accra calendar date so visitors see the same seasonal theme.
- Christmas displays a stronger falling-snow effect; New Year, Valentine's Day, Easter and Ghana rainy/dry seasons have their own visual treatment and welcome message.
- The theme is recalculated whenever the customer app loads. The automatic setting is the default; no admin selection is needed during the year.
- Manual overrides remain optional for testing or special campaigns. Return to Automatic to restore calendar-driven changes.
- Ghana's rainy/dry seasons are broad calendar guidance, not a live weather forecast.

## Security and remaining work
- Both new public tables have RLS enabled.
- Anonymous visitors can read only active, in-schedule adverts and the single public theme setting.
- Only authenticated users listed in `admin_users` can manage campaigns and theme settings.
- Uploaded media reuses the existing public `bigmk-furniture` bucket and its existing admin-only upload/update/delete policies; advert objects use the `ads/` prefix.
- Automated advertiser payment collection, click/impression analytics, advertiser invoicing and campaign revenue reporting are not yet connected. Do not describe those as live features.

## Database SQL
The applied schema is recorded in `database/ads-and-seasonal-themes.sql`.
