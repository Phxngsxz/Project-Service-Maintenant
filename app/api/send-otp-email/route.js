import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import sgMail from '@sendgrid/mail';

// Use global object to share storage across API routes
if (!global.otpStorage) {
  global.otpStorage = new Map();
}
if (!global.rateLimitStorage) {
  global.rateLimitStorage = new Map();
}

// Generate 6-digit OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function POST(request) {
  try {
    const { email } = await request.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email address' },
        { status: 400 }
      );
    }

    const now = Date.now();
    const fifteenMinutesAgo = now - 900000; // 15 minutes (changed from 1 hour for development)

    // Rate limiting using global storage (max 10 OTPs per 15 minutes)
    const attempts = global.rateLimitStorage.get(email) || [];
    const recentAttempts = attempts.filter(time => time > fifteenMinutesAgo);

    if (recentAttempts.length >= 10) {
      return NextResponse.json(
        { error: 'Too many OTP requests. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    global.rateLimitStorage.set(email, [...recentAttempts, now]);

    // Generate and store OTP
    const otp = generateOTP();
    const expiresAt = now + 300000; // 5 minutes

    global.otpStorage.set(email, { otp, expiresAt, createdAt: now });

    console.log(`[OTP] Generated for ${email}: ${otp}, expires at ${new Date(expiresAt).toLocaleTimeString()}`);

    // Email HTML template
    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px; text-align: center; }
            .header h1 { color: white; margin: 0; font-size: 28px; }
            .content { padding: 40px; }
            .otp-box { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; font-size: 36px; font-weight: bold; letter-spacing: 8px; text-align: center; padding: 25px; border-radius: 8px; margin: 30px 0; }
            .info { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
            .warning { color: #e74c3c; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔐 ยืนยันตัวตน</h1>
              <p style="color: #e0e7ff; margin-top: 10px;">รหัส OTP สำหรับสมัครสมาชิก</p>
            </div>
            <div class="content">
              <p>สวัสดีครับ/ค่ะ,</p>
              <p>ขอบคุณที่สมัครสมาชิกกับเรา! กรุณาใช้รหัส OTP ด้านล่างเพื่อยืนยันอีเมลของคุณ:</p>
              
              <div class="otp-box">${otp}</div>
              
              <div class="info">
                <p style="margin: 0;"><strong>⏰ รหัสนี้จะหมดอายุใน 5 นาที</strong></p>
                <p style="margin: 10px 0 0 0; font-size: 14px;">โปรดกรอกรหัสในหน้าสมัครสมาชิกภายในเวลาที่กำหนด</p>
              </div>
              
              <p class="warning">⚠️ หากคุณไม่ได้ทำการสมัครสมาชิก กรุณาเพิกเฉยอีเมลนี้</p>
              
              <p style="margin-top: 30px;">ด้วยความเคารพ,<br><strong>ทีมงาน Service Maintenance</strong></p>
            </div>
            <div class="footer">
              <p>อีเมลนี้ถูกส่งโดยอัตโนมัติ กรุณาอย่าตอบกลับ</p>
              <p>© ${new Date().getFullYear()} Service Maintenance Management System</p>
            </div>
          </div>
        </body>
      </html>
    `;

    // --- Send Email Logic ---

    // Option 1: Try SendGrid first
    if (process.env.SENDGRID_API_KEY) {
      try {
        console.log('Sending OTP via SendGrid...');
        sgMail.setApiKey(process.env.SENDGRID_API_KEY.replace(/\s/g, ''));

        const msg = {
          to: email,
          from: {
            email: process.env.SENDGRID_FROM || process.env.EMAIL_USER || 'no-reply@example.com',
            name: 'Service Maintenance System'
          },
          subject: '🔐 รหัส OTP สำหรับสมัครสมาชิก',
          text: `รหัส OTP ของคุณคือ: ${otp}\n\nรหัสนี้จะหมดอายุใน 5 นาที`,
          html: emailHtml
        };

        await sgMail.send(msg);
        console.log('✅ OTP sent via SendGrid');

        return NextResponse.json({
          success: true,
          message: 'OTP sent successfully',
          expiresIn: 300,
          provider: 'sendgrid'
        });
      } catch (sgError) {
        console.error('SendGrid Error:', sgError);
      }
    }

    // Option 2: Use Nodemailer
    console.log('Sending OTP via Nodemailer...');
    let transporter;
    let usingTestAccount = false;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const smtpConfig = {
        service: 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS.replace(/\s/g, '')
        }
      };

      if (process.env.EMAIL_HOST) {
        delete smtpConfig.service;
        smtpConfig.host = process.env.EMAIL_HOST;
        smtpConfig.port = parseInt(process.env.EMAIL_PORT || '587');
        smtpConfig.secure = process.env.EMAIL_SECURE === 'true';
      }

      transporter = nodemailer.createTransport(smtpConfig);

    } else if (process.env.NODE_ENV === 'development') {
      console.warn('Using Ethereal Test Account for OTP');
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: { user: testAccount.user, pass: testAccount.pass }
      });
      usingTestAccount = true;
    } else {
      throw new Error('Email credentials not found');
    }

    await transporter.verify();
    console.log('OTP SMTP Connection Verified');

    const info = await transporter.sendMail({
      from: `"Service Maintenance System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: '🔐 รหัส OTP สำหรับสมัครสมาชิก',
      text: `รหัส OTP ของคุณคือ: ${otp}\n\nรหัสนี้จะหมดอายุใน 5 นาที`,
      html: emailHtml
    });

    console.log('✅ OTP sent via Nodemailer:', info.messageId);

    const responsePayload = {
      success: true,
      message: 'OTP sent successfully',
      expiresIn: 300,
      messageId: info.messageId,
      provider: 'nodemailer'
    };

    if (usingTestAccount) {
      responsePayload.previewUrl = nodemailer.getTestMessageUrl(info);
      console.log('Preview URL:', responsePayload.previewUrl);
    }

    return NextResponse.json(responsePayload);

  } catch (error) {
    console.error('Error sending OTP:', error);

    let errorMsg = 'Failed to send OTP email';
    if (error.code === 'EAUTH') errorMsg = 'Email authentication failed';
    if (error.code === 'ECONNECTION') errorMsg = 'Cannot connect to email server';

    return NextResponse.json(
      { error: errorMsg, details: error.message },
      { status: 500 }
    );
  }
}
