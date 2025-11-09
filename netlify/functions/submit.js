const querystring = require("querystring");
const crypto = require("crypto");

const DOWNLOAD_SECRET = process.env.DOWNLOAD_SECRET || "change-me";

function sign(params) {
  const payload = new URLSearchParams(params).toString();
  return crypto.createHmac("sha256", DOWNLOAD_SECRET).update(payload).digest("base64url");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };

  const body = querystring.parse(event.body || "");
  const firstName = (body.firstName || "").trim();
  const lastName = (body.lastName || "").trim();
  const email = (body.email || "").trim();
  const phone = (body.phone || "").trim();

  const errors = [];
  if (!firstName) errors.push("First name is required.");
  if (!lastName) errors.push("Surname is required.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("A valid email is required.");
  if (!phone) errors.push("Phone number is required.");

  if (errors.length) {
    return {
      statusCode: 400,
      headers: { "content-type": "text/html; charset=utf-8" },
      body: `<div style="font-family:system-ui,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:760px;margin:40px auto;padding:24px;border:2px solid #fecaca;background:#fff1f2;border-radius:14px;color:#7f1d1d">
        <h2>Fix a couple of things:</h2>
        <ul>${errors.map(e => `<li>${e}</li>`).join("")}</ul>
        <p><a href="/">Back</a></p>
      </div>`
    };
  }

  const ts = Date.now().toString();
  const fullName = `${firstName} ${lastName}`.trim();
  const filename = `DISC Report - ${fullName}.pdf`;

  const params = { email, phone, name: fullName, ts };
  const sig = sign(params);
  const relUrl = `/.netlify/functions/download?email=${encodeURIComponent(email)}&phone=${encodeURIComponent(phone)}&name=${encodeURIComponent(fullName)}&ts=${encodeURIComponent(ts)}&sig=${encodeURIComponent(sig)}&filename=${encodeURIComponent(filename)}`;

  const html = `
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <div style="font-family:system-ui,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:760px;margin:40px auto;padding:28px;border:1px solid #2f3a64;border-radius:16px;background:#0b0f1d;color:#e6e8ee">
    <h2 style="margin:0 0 12px 0">Your report is ready, ${firstName}!</h2>
    <p>Click below to download your personalized DISC report. No email will be sent.</p>
    <p><a href="${relUrl}" style="display:inline-block;margin-top:8px;text-decoration:none;background:#e11d2e;color:#fff;padding:12px 16px;border-radius:12px;font-weight:800;">⬇ Download your report</a></p>
    <p style="margin-top:14px"><a href="/" style="color:#aab3d3">Generate another</a></p>
  </div>`;

  return { statusCode: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: html };
};
