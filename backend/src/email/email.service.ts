import { Injectable } from '@nestjs/common';
import { Resend } from 'resend';

function baseTemplate(title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#080B12;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#080B12;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#0E1219;border-radius:16px;border:1px solid rgba(255,255,255,0.06);overflow:hidden;">
          <tr>
            <td style="padding:32px 32px 24px;text-align:center;">
              <div style="font-size:24px;font-weight:800;color:#FFFFFF;letter-spacing:-0.5px;">MatNotes</div>
              <div style="margin-top:4px;font-size:12px;color:rgba(255,255,255,0.3);letter-spacing:1px;text-transform:uppercase;">BJJ Training Journal</div>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px;">
              <div style="height:1px;background:linear-gradient(to right,transparent,rgba(255,255,255,0.08),transparent);"></div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px;">
              <div style="height:1px;background:linear-gradient(to right,transparent,rgba(255,255,255,0.06),transparent);"></div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 28px;text-align:center;">
              <p style="margin:0;font-size:11px;color:rgba(255,255,255,0.2);line-height:1.5;">
                &copy; MatNotes — mymatnotes.com
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

@Injectable()
export class EmailService {
  private resend: Resend;

  constructor() {
    const apiKey = process.env.RESEND_API_KEY;
    if (apiKey) {
      this.resend = new Resend(apiKey);
    }
  }

  async sendBugReport(userEmail: string, userId: string, description: string) {
    if (!this.resend) {
      console.warn('RESEND_API_KEY not configured, skipping email');
      return;
    }
    const content = `
      <h1 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#FFFFFF;">Bug Report</h1>
      <div style="margin-bottom:16px;padding:12px;background-color:rgba(255,255,255,0.04);border-radius:8px;border:1px solid rgba(255,255,255,0.06);">
        <p style="margin:0 0 4px;font-size:12px;color:rgba(255,255,255,0.3);">User</p>
        <p style="margin:0;font-size:14px;color:rgba(255,255,255,0.7);">${userEmail}</p>
      </div>
      <div style="margin-bottom:16px;padding:12px;background-color:rgba(255,255,255,0.04);border-radius:8px;border:1px solid rgba(255,255,255,0.06);">
        <p style="margin:0 0 4px;font-size:12px;color:rgba(255,255,255,0.3);">User ID</p>
        <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.4);font-family:monospace;">${userId}</p>
      </div>
      <div style="padding:12px;background-color:rgba(255,255,255,0.04);border-radius:8px;border:1px solid rgba(255,255,255,0.06);">
        <p style="margin:0 0 4px;font-size:12px;color:rgba(255,255,255,0.3);">Description</p>
        <p style="margin:0;font-size:14px;color:rgba(255,255,255,0.7);line-height:1.6;white-space:pre-wrap;">${description}</p>
      </div>`;

    await this.resend.emails.send({
      from: 'MatNotes <noreply@mymatnotes.com>',
      to: 'support@mymatnotes.com',
      subject: `Bug Report from ${userEmail}`,
      html: baseTemplate('Bug Report', content),
    });
  }
}
