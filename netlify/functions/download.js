const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const REPORT_PATH = path.join(process.cwd(), "reports", "DISC_Report_Sample.pdf");
const LOGO_BADGE_PATH = path.join(process.cwd(), "assets", "kwe-disc-badge.png");
const LOGO_KW_PATH = path.join(process.cwd(), "assets", "kw-explore-logo.png");

const DOWNLOAD_SECRET = process.env.DOWNLOAD_SECRET || "change-me";
const MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes

function verify(params, sig) {
  const payload = new URLSearchParams(params).toString();
  const expected = crypto.createHmac("sha256", DOWNLOAD_SECRET).update(payload).digest("base64url");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig || ""));
  } catch (_e) {
    return false;
  }
}

exports.handler = async (event) => {
  try {
    const q = event.queryStringParameters || {};
    const email = q.email || "";
    const phone = q.phone || "";
    const name = q.name || "User";
    const ts = Number(q.ts || 0);
    const sig = q.sig || "";
    const filename = (q.filename || `DISC Report - ${name}.pdf`).replace(/\r|\n/g, "");

    if (!email || !phone || !ts || !sig) {
      return { statusCode: 400, body: "Missing parameters." };
    }
    if (Date.now() - ts > MAX_AGE_MS) {
      return { statusCode: 410, body: "This download link has expired." };
    }
    const ok = verify({ email, phone, name, ts }, sig);
    if (!ok) {
      return { statusCode: 403, body: "Invalid signature." };
    }

    // Load sample report
    const sampleBytes = fs.readFileSync(REPORT_PATH);
    const sampleDoc = await PDFDocument.load(sampleBytes);

    // Create a new doc and add a cover page
    const doc = await PDFDocument.create();
    const page = doc.addPage([595.28, 841.89]); // A4

    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const font2 = await doc.embedFont(StandardFonts.Helvetica);

    // Background
    page.drawRectangle({
      x: 0, y: 0, width: page.getWidth(), height: page.getHeight(),
      color: rgb(0.04, 0.06, 0.12),
    });

    // Accent bar
    page.drawRectangle({ x: 0, y: page.getHeight()-90, width: page.getWidth(), height: 90, color: rgb(0.88, 0.07, 0.12) });

    // Logos (best effort)
    try {
      if (fs.existsSync(LOGO_BADGE_PATH)) {
        const badgeBytes = fs.readFileSync(LOGO_BADGE_PATH);
        const badge = await doc.embedPng(badgeBytes);
        page.drawImage(badge, { x: 36, y: page.getHeight()-80, width: 48, height: 48 });
      }
      if (fs.existsSync(LOGO_KW_PATH)) {
        const kwBytes = fs.readFileSync(LOGO_KW_PATH);
        const kw = await doc.embedPng(kwBytes);
        page.drawImage(kw, { x: page.getWidth()-220, y: page.getHeight()-74, width: 200, height: 40 });
      }
    } catch (_) {}

    // Title
    page.drawText("KWE DISC PROFILE", { x: 36, y: page.getHeight()-130, size: 22, font, color: rgb(1,1,1) });
    page.drawText("Personalized Report", { x: 36, y: page.getHeight()-160, size: 14, font: font2, color: rgb(0.85,0.88,0.94) });

    // Person
    page.drawText("Name:", { x: 36, y: page.getHeight()-210, size: 12, font: font2, color: rgb(0.73,0.76,0.9) });
    page.drawText(name, { x: 120, y: page.getHeight()-210, size: 14, font, color: rgb(0.95,0.96,0.99) });
    page.drawText("Email:", { x: 36, y: page.getHeight()-235, size: 12, font: font2, color: rgb(0.73,0.76,0.9) });
    page.drawText(email, { x: 120, y: page.getHeight()-235, size: 12, font: font2, color: rgb(0.95,0.96,0.99) });
    page.drawText("Phone:", { x: 36, y: page.getHeight()-260, size: 12, font: font2, color: rgb(0.73,0.76,0.9) });
    page.drawText(phone, { x: 120, y: page.getHeight()-260, size: 12, font: font2, color: rgb(0.95,0.96,0.99) });

    page.drawText("This cover page was generated automatically. The following pages include the DISC content.", {
      x: 36, y: page.getHeight()-310, size: 10, font: font2, color: rgb(0.78,0.81,0.92)
    });

    // Append the sample report
    const copied = await doc.copyPages(sampleDoc, sampleDoc.getPageIndices());
    copied.forEach(p => doc.addPage(p));

    const bytes = await doc.save();
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`
      },
      isBase64Encoded: true,
      body: Buffer.from(bytes).toString("base64"),
    };
  } catch (e) {
    console.error(e);
    return { statusCode: 500, body: "Failed to generate report." };
  }
};
