export type OtpPurpose = "signup" | "recovery" | "magiclink" | "invite" | "reauthentication" | "founder";

const copy: Record<OtpPurpose, { subject: string; title: string; description: string }> = {
  founder: { subject: "Your Northfield founder verification code", title: "Your studio, securely.", description: "Enter this eight-digit code on Northfield to verify access to Founder Console. It expires in five minutes and works only for the browser session that requested it." },
  signup: { subject: "Your Northfield verification code", title: "Your next chapter starts here.", description: "Enter this code on Northfield to verify your email and finish creating your account." },
  recovery: { subject: "Reset your Northfield password", title: "A fresh start, securely.", description: "Enter this code on Northfield to verify your password reset request." },
  magiclink: { subject: "Your Northfield sign-in code", title: "Welcome back to your space.", description: "Enter this code on Northfield to finish signing in." },
  invite: { subject: "Your Northfield invitation code", title: "Good things start together.", description: "Enter this code on Northfield to verify your invitation." },
  reauthentication: { subject: "Confirm your Northfield account", title: "A quick security check.", description: "Enter this code on Northfield to confirm it’s you." },
};

export function renderOtpEmail(code: string, purpose: OtpPurpose, name = "") {
  if (!/^\d{6,8}$/.test(code)) throw new Error("Invalid verification code");
  const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
  const content = copy[purpose];
  const greeting = name.trim() ? `Hello ${escape(name.trim().slice(0, 100))},` : "Hello there,";
  const textContent = `${name.trim() ? "Hello " + name.trim().slice(0, 100) : "Hello there"},\n\n${content.description}\n\nYour code is ${code}\n\nUse the latest code and keep it private. If it expires, request another on Northfield. If you didn’t request this, you can ignore this email.\n\nNorthfield Studio\nYour project, together.`;
  const htmlContent = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${content.subject}</title></head>
<body style="margin:0;padding:0;background:#f3efe5;color:#213b30;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your Northfield code is ready. Enter it on the page where you requested it.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3efe5"><tr><td align="center" style="padding:36px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px">
<tr><td style="padding:0 12px 24px;font-size:24px;font-weight:700;letter-spacing:-1px"><span style="color:#506332">✦</span> northfield<span style="color:#506332">.</span></td></tr>
<tr><td style="background:#fcfbf6;border:1px solid #dedfd3;border-radius:24px;overflow:hidden">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:34px 28px 28px;border-bottom:1px solid #dedfd3">
<p style="margin:0 0 18px;font-size:11px;letter-spacing:2px;font-weight:bold;color:#61715e;text-transform:uppercase">YOUR SPACE, SECURELY</p>
<h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:36px;line-height:1.13;letter-spacing:-1px;font-weight:400">${content.title}</h1></td></tr>
<tr><td style="padding:28px"><p style="margin:0 0 12px;font-size:15px;line-height:1.6">${greeting}</p>
<p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#58685c">${content.description}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#d7ff39;border:1px solid #c5dc62;border-radius:16px;padding:24px 8px">
<p style="margin:0 0 10px;font-size:10px;letter-spacing:2px;color:#334129;font-weight:bold">YOUR ONE-TIME CODE</p>
<p aria-label="Verification code ${code}" style="margin:0;font-family:'Courier New',monospace;font-size:32px;line-height:1.25;letter-spacing:5px;font-weight:700;color:#172d22">${code}</p></td></tr></table>
<p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#61715e">Use the latest code and keep it private. If it expires, request another on Northfield.</p>
<p style="margin:18px 0 0;padding-top:18px;border-top:1px solid #e1e4d8;font-size:12px;line-height:1.7;color:#71806e">If you didn’t request this, you can ignore this email.</p></td></tr>
<tr><td style="background:#213b30;color:#f7f6ed;padding:22px 28px;border-radius:0 0 24px 24px"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px">Your project, together.</p><p style="margin:7px 0 0;font-size:12px;color:#d2ddc9">Websites. Design. Possibilities.</p></td></tr></table></td></tr>
<tr><td align="center" style="padding:22px 16px;font-size:11px;line-height:1.7;color:#71806e">Northfield Studio · Account security<br>This is a transactional email about your account.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: content.subject, htmlContent, textContent };
}

export async function sendOtpEmail(input: {
  apiKey: string; senderEmail: string; email: string; name?: string; code: string; purpose: OtpPurpose; eventId: string;
}, transport: typeof fetch = fetch) {
  const content = renderOtpEmail(input.code, input.purpose, input.name);
  const response = await transport("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": input.apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { name: "Northfield Studio", email: input.senderEmail }, to: [{ email: input.email }], ...content, headers: { IdempotencyKey: input.eventId }, tags: ["northfield-auth", input.purpose] }),
    signal: AbortSignal.timeout(8000), redirect: "error",
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
  const result = await response.json() as { messageId?: string };
  if (!result.messageId) throw new Error("Email provider did not acknowledge delivery request");
  return result.messageId;
}
