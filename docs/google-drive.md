# Google Drive for PPT submissions

Teams can submit only after these steps. Until then the Admin Panel says "Not
set up" and the submission window cannot be opened. No file is ever reported as
saved unless Google Drive confirmed it.

Use the organisers' Google account, not a personal one. Its free storage is
shared with Gmail and Photos, and one PPT can be up to 25 MB.

## 1. Create the Google project

1. Open <https://console.cloud.google.com> with the organisers' account and
   create a project, for example `udbhav-2k27`.
2. APIs & Services → Library → **Google Drive API** → Enable.
3. APIs & Services → OAuth consent screen: type **External**. Fill in the app
   name and email. Add only the scope `https://www.googleapis.com/auth/drive.file`.
4. On the same screen choose **Publish app** ("In production"). In "Testing"
   Google cancels the sign-in after 7 days and submissions stop.
5. APIs & Services → Credentials → Create credentials → **OAuth client ID** →
   Web application. Add this redirect URI:
   `https://developers.google.com/oauthplayground`

## 2. Get the refresh token

1. Open <https://developers.google.com/oauthplayground>.
2. Gear icon → tick **Use your own OAuth credentials** → enter the client ID and
   client secret.
3. In step 1 type the scope `https://www.googleapis.com/auth/drive.file` →
   Authorize APIs → sign in with the organisers' account.
4. Step 2 → **Exchange authorization code for tokens** → copy the refresh token.

## 3. Save the secrets

Supabase dashboard → Edge Functions → Secrets. Never put them in a `.env` file,
in the repository or in a chat.

- `GOOGLE_DRIVE_CLIENT_ID`
- `GOOGLE_DRIVE_CLIENT_SECRET`
- `GOOGLE_DRIVE_REFRESH_TOKEN`

## 4. Connect

Admin Panel → PPT Submissions → **Create Drive folder**. This creates the
private folder "UDBHAV 2K27 PPT Submissions" in that Drive. You may move or
rename it, but keep its sharing **Restricted**: uploads into a public folder are
refused. To let another organiser use the "View" button, share the folder with
their Google account.

The permission `drive.file` lets the website reach only the folder and files it
created itself. It cannot see anything else in that Drive.
