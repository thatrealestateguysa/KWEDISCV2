# KWE DISC – Netlify (Download Only)

No email is sent. The app generates a personalized **cover page** with the submitted details and appends the sample DISC report. The user downloads the PDF immediately.

## Deploy
1. Push this folder to a GitHub repo.
2. In Netlify: **Add new site → Import from GitHub**.
3. Build settings:
   - Build command: *(blank)*
   - Publish directory: `public`
4. Environment variable (Site settings → Environment):
   - `DOWNLOAD_SECRET` (any long random string; used for the signed download link).
5. Deploy and open your site. Submit the form, then click **Download your report**.

## Change the report
Replace `reports/DISC_Report_Sample.pdf` with your own PDF. Logos live in `assets/` (used on the generated cover page).
