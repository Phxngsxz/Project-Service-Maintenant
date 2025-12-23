// src/app/api/send-quote-email/route.js
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import sgMail from '@sendgrid/mail';

export async function POST(request) {
  console.log('API route called');
  
  try {
    const body = await request.json();
    console.log('Request body received:', body);
    
    const {
      to,
      customerName,
      queueNumber,
      repairDetails,
      price,
      estimatedDays,
      notes,
      createdDate
    } = body;

    // ตรวจสอบข้อมูลที่จำเป็น
    if (!to || !customerName || !queueNumber || !repairDetails || !price || !estimatedDays) {
      console.error('Missing required fields');
      return NextResponse.json(
        { error: 'Missing required fields' }, 
        { status: 400 }
      );
    }

    // --- ส่วนการคำนวณตัวเลข (VAT และ ยอดรวม) ---
    const subtotal = parseFloat(price);
    const vat = subtotal * 0.07; // คำนวณ VAT 7%
    const grandTotal = subtotal + vat; // ยอดสุทธิ
    
    // ฟังก์ชันแปลงตัวเลขเป็นลูกน้ำ (Helper)
    const fmt = (num) => num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // --- ส่วน HTML ใบเสนอราคา (ดีไซน์ทางการ A4) ---
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="th">
      <head>
        <meta charset="UTF-8">
        <title>ใบเสนอราคา</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;700&display=swap" rel="stylesheet">
        <style>
          /* Reset Style */
          body, table, td { -webkit-text-size-adjust: 100%; font-family: 'Sarabun', Arial, sans-serif; }
          table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
          
          /* Main Style */
          body { margin: 0; padding: 0; background-color: #f5f5f5; color: #000; }
          
          .wrapper { width: 100%; background-color: #f5f5f5; padding: 20px 0; }
          
          .main-table {
            background-color: #ffffff;
            margin: 0 auto;
            width: 100%;
            max-width: 700px; /* ขนาด A4 โดยประมาณ */
            border: 1px solid #ccc;
            box-shadow: 0 0 10px rgba(0,0,0,0.1);
          }

          /* Borders */
          .bd { border: 1px solid #000; }
          .bd-t { border-top: 1px solid #000; }
          .bd-b { border-bottom: 1px solid #000; }
          .bd-r { border-right: 1px solid #000; }
          .bd-l { border-left: 1px solid #000; }
          .bd-double-b { border-bottom: 3px double #000; }
          
          /* Text Align */
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .text-left { text-align: left; }
          .font-bold { font-weight: bold; }
          
          /* Padding */
          .p-1 { padding: 5px; }
          .p-2 { padding: 10px; }
          .px-4 { padding-left: 20px; padding-right: 20px; }
          .py-4 { padding-top: 20px; padding-bottom: 20px; }
        </style>
      </head>
      <body>
        <center class="wrapper">
          <table class="main-table" cellpadding="0" cellspacing="0">
            
            <tr>
              <td class="px-4 py-4">
                <table width="100%">
                  <tr>
                    <td width="60%" valign="top">
                      <h2 style="margin: 0 0 5px 0; font-size: 20px;">บริษัท คอมพิวเตอร์ เซอร์วิส จำกัด</h2>
                      <p style="margin: 0; font-size: 12px; color: #555; line-height: 1.4;">
                        123 ถนนไอที แขวงเทคโนโลยี เขตดิจิทัล<br>
                        กรุงเทพมหานคร 10xxx<br>
                        โทร: 02-123-4567 | อีเมล: support@example.com<br>
                        เลขประจำตัวผู้เสียภาษี: 0123456789012
                      </p>
                    </td>
                    <td width="40%" valign="top" class="text-right">
                      <h1 style="margin: 0; font-size: 24px;">ใบเสนอราคา</h1>
                      <p style="margin: 0; font-size: 14px; font-weight: bold;">QUOTATION</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td class="px-4">
                <table width="100%" class="bd" cellpadding="0" cellspacing="0">
                  <tr>
                    <td width="60%" valign="top" class="p-2 bd-r">
                      <table width="100%" style="font-size: 13px;">
                        <tr>
                          <td width="70" valign="top"><strong>ชื่อลูกค้า:</strong></td>
                          <td>${customerName}</td>
                        </tr>
                        <tr>
                          <td valign="top"><strong>อีเมล:</strong></td>
                          <td>${to}</td>
                        </tr>
                        <tr>
                          <td valign="top"><strong>ที่อยู่:</strong></td>
                          <td>(ลูกค้าทั่วไป)</td>
                        </tr>
                      </table>
                    </td>
                    <td width="40%" valign="top" class="p-2">
                      <table width="100%" style="font-size: 13px;">
                        <tr>
                          <td width="100"><strong>เลขที่:</strong></td>
                          <td class="text-right">${queueNumber}</td>
                        </tr>
                        <tr>
                          <td><strong>วันที่:</strong></td>
                          <td class="text-right">${createdDate}</td>
                        </tr>
                        <tr>
                          <td><strong>ยืนราคาภายใน:</strong></td>
                          <td class="text-right">7 วัน</td>
                        </tr>
                        <tr>
                          <td><strong>กำหนดส่ง:</strong></td>
                          <td class="text-right">${estimatedDays} วัน</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr><td style="height: 15px;"></td></tr>

            <tr>
              <td class="px-4">
                <table width="100%" class="bd" cellpadding="0" cellspacing="0" style="font-size: 13px;">
                  <tr style="background-color: #f0f0f0;">
                    <td width="10%" class="text-center p-1 bd-r bd-b font-bold">ลำดับ</td>
                    <td width="50%" class="text-center p-1 bd-r bd-b font-bold">รายการสินค้า / รายละเอียด</td>
                    <td width="10%" class="text-center p-1 bd-r bd-b font-bold">จำนวน</td>
                    <td width="15%" class="text-center p-1 bd-r bd-b font-bold">ราคา/หน่วย</td>
                    <td width="15%" class="text-center p-1 bd-b font-bold">จำนวนเงิน</td>
                  </tr>
                  
                  <tr>
                    <td class="text-center p-2 bd-r" valign="top" style="height: 150px;">1</td>
                    <td class="text-left p-2 bd-r" valign="top">
                      <strong>บริการซ่อมคอมพิวเตอร์ / อุปกรณ์ไอที</strong><br>
                      <span style="color: #444;">- ${repairDetails.replace(/\n/g, '<br>- ')}</span>
                    </td>
                    <td class="text-center p-2 bd-r" valign="top">1.00</td>
                    <td class="text-right p-2 bd-r" valign="top">${fmt(subtotal)}</td>
                    <td class="text-right p-2" valign="top">${fmt(subtotal)}</td>
                  </tr>

                  <tr>
                     <td class="bd-r bd-t">&nbsp;</td>
                     <td class="bd-r bd-t">&nbsp;</td>
                     <td class="bd-r bd-t">&nbsp;</td>
                     <td class="bd-r bd-t">&nbsp;</td>
                     <td class="bd-t">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td class="px-4">
                <table width="100%" cellpadding="0" cellspacing="0" class="bd" style="border-top: none; font-size: 13px;">
                  <tr>
                    <td width="60%" valign="top" class="p-2 bd-r">
                      <strong>หมายเหตุ:</strong><br>
                      <div style="color: #555; margin-top: 5px;">
                        ${notes ? notes : '- ไม่มีหมายเหตุเพิ่มเติม -'}
                      </div>
                      <br><br>
                      <div style="font-size: 12px; border: 1px solid #ddd; padding: 5px; text-align: center; background: #fafafa;">
                        (ตัวอักษร) &nbsp; *** ${grandTotal.toLocaleString('th-TH')} บาทถ้วน ***
                      </div>
                    </td>
                    
                    <td width="40%" valign="top" style="padding: 0;">
                      <table width="100%" cellpadding="5" cellspacing="0">
                        <tr>
                          <td class="text-right bd-b">รวมเงิน:</td>
                          <td class="text-right bd-b font-bold" width="90">${fmt(subtotal)}</td>
                        </tr>
                        <tr>
                          <td class="text-right bd-b">ส่วนลด:</td>
                          <td class="text-right bd-b">0.00</td>
                        </tr>
                        <tr>
                          <td class="text-right bd-b">มูลค่าหลังหักส่วนลด:</td>
                          <td class="text-right bd-b">${fmt(subtotal)}</td>
                        </tr>
                        <tr>
                          <td class="text-right bd-b">ภาษีมูลค่าเพิ่ม 7%:</td>
                          <td class="text-right bd-b">${fmt(vat)}</td>
                        </tr>
                        <tr style="background-color: #eee;">
                          <td class="text-right font-bold">จำนวนเงินทั้งสิ้น:</td>
                          <td class="text-right font-bold">${fmt(grandTotal)}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr><td style="height: 30px;"></td></tr>

            <tr>
              <td class="px-4" style="padding-bottom: 40px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td width="45%" align="center">
                      <div style="border-bottom: 1px solid #000; width: 80%; height: 40px;"></div>
                      <div style="margin-top: 5px; font-size: 13px;">
                        ( พนักงานฝ่ายขาย )<br>
                        ผู้เสนอราคา<br>
                        วันที่ ${createdDate}
                      </div>
                    </td>
                    <td width="10%"></td>
                    <td width="45%" align="center">
                      <div style="border-bottom: 1px solid #000; width: 80%; height: 40px;"></div>
                      <div style="margin-top: 5px; font-size: 13px;">
                        ( ${customerName} )<br>
                        ผู้ตกลงจ้าง/อนุมัติซ่อม<br>
                        วันที่ _____/_____/_____
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            
          </table>
          <div style="text-align: center; margin-top: 10px; color: #999; font-size: 11px;">
            เอกสารนี้สร้างโดยระบบอัตโนมัติจาก Computer Repair System
          </div>
        </center>
      </body>
      </html>
    `;

    // --- เริ่มกระบวนการส่งอีเมล ---
    
    // Option 1: ใช้ SendGrid (ถ้ามี API Key)
    if (process.env.SENDGRID_API_KEY) {
      try {
        console.log('Sending via SendGrid...');
        sgMail.setApiKey(process.env.SENDGRID_API_KEY.replace(/\s/g, ''));

        const msg = {
          to: to,
          from: {
            email: process.env.SENDGRID_FROM || process.env.EMAIL_USER || 'no-reply@example.com',
            name: 'บริษัท คอมพิวเตอร์ เซอร์วิส จำกัด'
          },
          subject: `ใบเสนอราคา - เลขที่ ${queueNumber}`,
          text: `เรียนคุณ ${customerName} ใบเสนอราคาเลขที่ ${queueNumber} ยอดสุทธิ ${fmt(grandTotal)} บาท`,
          html: htmlContent
        };

        const sgRes = await sgMail.send(msg);
        console.log('✅ SendGrid success');
        return NextResponse.json({ success: true, provider: 'sendgrid', info: sgRes[0] });
      } catch (sgError) {
        console.error('SendGrid Error:', sgError);
        // ถ้า SendGrid พลาด ให้ไหลลงไปใช้ Nodemailer
      }
    }

    // Option 2: ใช้ Nodemailer (SMTP / Gmail App Password)
    console.log('Preparing Nodemailer transporter...');
    let transporter;
    let usingTestAccount = false;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      // ใช้ SMTP จริง
      const smtpConfig = {
        service: 'gmail', // หรือถ้าใช้ Host อื่นให้ปรับตรงนี้
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS.replace(/\s/g, '')
        }
      };
      
      // กรณีระบุ Host เอง
      if (process.env.EMAIL_HOST) {
        delete smtpConfig.service;
        smtpConfig.host = process.env.EMAIL_HOST;
        smtpConfig.port = parseInt(process.env.EMAIL_PORT || '587');
        smtpConfig.secure = process.env.EMAIL_SECURE === 'true';
      }

      transporter = nodemailer.createTransport(smtpConfig);

    } else if (process.env.NODE_ENV === 'development') {
      // ใช้ Ethereal Test Account (สำหรับ Dev เท่านั้น)
      console.warn('Using Ethereal Test Account');
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: { user: testAccount.user, pass: testAccount.pass }
      });
      usingTestAccount = true;
    } else {
      throw new Error('Email credentials not found (EMAIL_USER/EMAIL_PASS)');
    }

    // ทดสอบ Connection ก่อนส่ง
    try {
      await transporter.verify();
      console.log('SMTP Connection Verified');
    } catch (verifyErr) {
      console.error('SMTP Connection Failed:', verifyErr);
      throw verifyErr;
    }

    // ส่งอีเมล
    const info = await transporter.sendMail({
      from: `"บริษัท คอมพิวเตอร์ เซอร์วิส จำกัด" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: `ใบเสนอราคาบริการซ่อม - เลขที่ ${queueNumber}`,
      text: `เรียนคุณ ${customerName}\n\nทางบริษัทขอส่งใบเสนอราคาเลขที่ ${queueNumber}\nยอดสุทธิ: ${fmt(grandTotal)} บาท\n\nกรุณาตรวจสอบรายละเอียดในไฟล์แนบ (HTML)\n\nขอบคุณครับ`,
      html: htmlContent,
    });

    console.log('✅ Email sent via Nodemailer:', info.messageId);

    const responsePayload = {
      success: true,
      messageId: info.messageId,
      provider: 'nodemailer'
    };

    if (usingTestAccount) {
      responsePayload.previewUrl = nodemailer.getTestMessageUrl(info);
      console.log('Preview URL:', responsePayload.previewUrl);
    }

    return NextResponse.json(responsePayload);

  } catch (error) {
    console.error('❌ API Error:', error);
    
    let errorMsg = 'Failed to send email';
    if (error.code === 'EAUTH') errorMsg = 'Authentication failed (Check App Password)';
    if (error.code === 'ECONNECTION') errorMsg = 'Connection to email server failed';

    return NextResponse.json({
      success: false,
      error: errorMsg,
      details: error.message
    }, { status: 500 });
  }
}