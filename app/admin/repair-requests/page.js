"use client";

import { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  updateDoc,
  doc,
  deleteDoc,
  getFirestore,
  addDoc,
} from "firebase/firestore";
import { app } from "../../firebaseConfig";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import Swal from "sweetalert2";
import QuotationModal from "../../components/QuotationModal";

export default function AdminRepairRequests() {
  const [repairRequests, setRepairRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  // quoteData state removed as it is handled in QuotationModal
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const requestsPerPage = 10;
  const db = getFirestore(app);



  // ส่งอีเมลผ่าน API (แก้ไขให้มี error handling ที่ดีขึ้น)
  const sendEmailNotification = async (emailData) => {
    try {
      const response = await fetch('/api/send-quote-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: emailData.customerEmail,
          customerName: emailData.customerName,
          queueNumber: emailData.queueNumber,
          repairDetails: emailData.repairDetails,
          price: emailData.price,
          estimatedDays: emailData.estimatedDays,
          notes: emailData.notes,
          createdDate: new Date().toLocaleDateString('th-TH')
        }),
      });

      if (!response.ok) {
        // อ่าน response body แม้จะเป็น error
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = { error: `HTTP ${response.status}` };
        }

        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      return { success: true, messageId: result.messageId };

    } catch (error) {
      console.error('Error sending email:', error);

      // ปรับปรุง error message ให้ชัดเจนขึ้น
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต');
      }

      throw error;
    }
  };

  // ดึงข้อมูลคำขอซ่อม + users
  useEffect(() => {
    const fetchRepairRequests = async () => {
      try {
        // ดึง users ทั้งหมดมาเก็บใน map
        const usersSnapshot = await getDocs(collection(db, "users"));
        const usersMap = {};
        usersSnapshot.forEach((userDoc) => {
          const userData = userDoc.data();
          usersMap[userDoc.id] = {
            displayName: userData.displayName || "ไม่มีชื่อ",
            email: userData.email || ""
          };
        });

        // ดึง repairRequests
        const querySnapshot = await getDocs(collection(db, "repairRequests"));
        const requests = [];
        querySnapshot.forEach((requestDoc) => {
          const data = requestDoc.data();
          requests.push({
            id: requestDoc.id,
            ...data,
            userName: usersMap[data.userId]?.displayName || "ไม่พบข้อมูล",
            userEmail: usersMap[data.userId]?.email || "",
            createdAt: data.createdAt?.toDate
              ? data.createdAt.toDate()
              : new Date(data.createdAt),
          });
        });

        // จัดเรียงตามวันที่
        const sortedRequests = requests.sort((a, b) => {
          if (!a.createdAt) return 1;
          if (!b.createdAt) return -1;
          return b.createdAt - a.createdAt;
        });

        setRepairRequests(sortedRequests);
      } catch (error) {
        console.error("Error fetching repair requests:", error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถดึงข้อมูลคำขอซ่อมได้",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchRepairRequests();
  }, [db]);

  // อัปเดตสถานะการซ่อม
  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await updateDoc(doc(db, "repairRequests", id), {
        status: newStatus,
        updatedAt: new Date(),
      });

      setRepairRequests((prev) =>
        prev.map((request) =>
          request.id === id ? { ...request, status: newStatus } : request
        )
      );

      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "อัปเดตสถานะสำเร็จ",
        timer: 2000,
        showConfirmButton: false
      });
    } catch (error) {
      console.error("Error updating status:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ไม่สามารถอัปเดตสถานะได้",
      });
    }
  };

  // เปิด Modal สร้างใบเสนอราคา
  const handleCreateQuote = (request) => {
    setSelectedRequest(request);
    setShowQuoteModal(true);
  };

  // Helper: บันทึกใบเสนอราคา
  const saveQuoteToFirestore = async (formData) => {
    try {
      // บันทึกใบเสนอราคาลงฐานข้อมูล
      const quoteDoc = await addDoc(collection(db, "repairQuotes"), {
        requestId: selectedRequest.id,
        userId: selectedRequest.userId,
        queueNumber: formData.queueNumber,
        customerName: selectedRequest.userName,
        customerEmail: selectedRequest.userEmail,
        originalDescription: selectedRequest.description,
        repairDetails: formData.repairDetails,
        price: parseFloat(formData.price),
        estimatedDays: parseInt(formData.estimatedDays),
        notes: formData.notes || "",
        status: "pending_approval", // รอการอนุมัติจากลูกค้า
        createdAt: new Date(),
      });

      // อัปเดตสถานะคำขอซ่อมเป็น "quoted"
      await updateDoc(doc(db, "repairRequests", selectedRequest.id), {
        status: "quoted",
        quoteId: quoteDoc.id,
        updatedAt: new Date(),
      });

      // อัปเดต state
      setRepairRequests(prev =>
        prev.map(request =>
          request.id === selectedRequest.id
            ? { ...request, status: "quoted", quoteId: quoteDoc.id }
            : request
        )
      );

      return quoteDoc.id;

    } catch (error) {
      console.error("Error creating quote:", error);
      throw new Error('ไม่สามารถบันทึกใบเสนอราคาได้');
    }
  };

  // Helper: พิมพ์ใบเสนอราคา (แบบทางการ)
  const printQuoteDocument = (formData) => {
    const today = new Date();
    const validUntil = new Date(today);
    validUntil.setDate(validUntil.getDate() + 7); // Valid for 7 days

    const printContent = `
      <div class="a4-page">
        <!-- Header -->
        <div class="header">
          <div class="company-info">
            <div class="logo-area">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
              </svg>
              <h1 class="company-name">ร้านซ่อมคอมพิวเตอร์ (SMMS)</h1>
            </div>
            <p>123 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพมหานคร 10200</p>
            <p>โทร: 02-xxx-xxxx | อีเมล: support@example.com</p>
            <p>เลขประจำตัวผู้เสียภาษี: 0-1234-56789-00-0</p>
          </div>
          <div class="document-info">
            <h2 class="doc-title">ใบเสนอราคา</h2>
            <h3 class="doc-subtitle">QUOTATION</h3>
            <table class="meta-table">
              <tr>
                <th>เลขที่เอกสาร:</th>
                <td>${formData.queueNumber}</td>
              </tr>
              <tr>
                <th>วันที่:</th>
                <td>${today.toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })}</td>
              </tr>
              <tr>
                <th>ใช้ได้ถึง:</th>
                <td>${validUntil.toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })}</td>
              </tr>
            </table>
          </div>
        </div>

        <div class="divider"></div>

        <!-- Customer Info -->
        <div class="customer-section">
          <div class="bill-to">
            <h3>ลูกค้า (Bill To):</h3>
            <p><strong>ชื่อ:</strong> ${selectedRequest.userName}</p>
            <p><strong>อีเมล:</strong> ${selectedRequest.userEmail || '-'}</p>
            <p><strong>เบอร์โทรศัพท์:</strong> -</p>
          </div>
          <div class="device-info">
            <h3>ข้อมูลอุปกรณ์ (Device Info):</h3>
            <p><strong>ประเภท:</strong> ${selectedRequest.deviceType}</p>
            <p><strong>รุ่น/Model:</strong> ${selectedRequest.model || '-'}</p>
            <p><strong>อาการเสีย:</strong> ${selectedRequest.description}</p>
          </div>
        </div>

        <!-- Items Table -->
        <table class="items-table">
          <thead>
            <tr>
              <th style="width: 50px; text-align: center;">ลำดับ<br>No.</th>
              <th style="text-align: left;">รายการ<br>Description</th>
              <th style="width: 80px; text-align: center;">จำนวน<br>Qty</th>
              <th style="width: 120px; text-align: right;">ราคาต่อหน่วย<br>Unit Price</th>
              <th style="width: 120px; text-align: right;">จำนวนเงิน<br>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align: center;">1</td>
              <td>
                <strong>ค่าบริการซ่อม / อะไหล่ (Repair Service / Parts)</strong><br>
                <span style="color: #666; font-size: 12px;">${formData.repairDetails.replace(/\n/g, '<br>')}</span>
              </td>
              <td style="text-align: center;">1</td>
              <td style="text-align: right;">${parseFloat(formData.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right;">${parseFloat(formData.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <!-- Empty rows for spacing -->
            <tr><td colspan="5" style="height: 20px; border: none;"></td></tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" rowspan="3" style="vertical-align: top; padding: 10px; background-color: #f9fafb;">
                <strong>หมายเหตุ (Remarks):</strong><br>
                ${formData.notes ? formData.notes.replace(/\n/g, '<br>') : '-'}
                <br><br>
                <strong>ระยะเวลาดำเนินการ (Estimated Time):</strong> ${formData.estimatedDays} วัน
              </td>
              <td style="text-align: right; font-weight: bold;">รวมเป็นเงิน (Subtotal)</td>
              <td style="text-align: right;">${parseFloat(formData.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style="text-align: right;">ภาษีมูลค่าเพิ่ม 7% (VAT)</td>
              <td style="text-align: right;">-</td>
            </tr>
            <tr class="grand-total">
              <td style="text-align: right; font-weight: bold;">จำนวนเงินรวมทั้งสิ้น<br>(Grand Total)</td>
              <td style="text-align: right; font-weight: bold; font-size: 18px;">${parseFloat(formData.price).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท</td>
            </tr>
          </tfoot>
        </table>

        <!-- Terms & Signatures -->
        <div class="footer-section">
          <div class="terms">
            <h3>เงื่อนไขการให้บริการ (Terms & Conditions):</h3>
            <ol>
              <li>ใบเสนอราคานี้มีผลบังคับใช้ภายใน 7 วันนับจากวันที่ออกเอกสาร</li>
              <li>การรับประกันงานซ่อม 30 วัน (เฉพาะอาการเดิม)</li>
              <li>กรุณาชำระเงินเต็มจำนวนหลังงานซ่อมเสร็จสิ้น</li>
            </ol>
          </div>
          
          <div class="signatures">
            <div class="signature-box">
              <div class="sign-line"></div>
              <p>ลงชื่อลูกค้า (Customer Signature)</p>
              <p>วันที่ (Date): ______/______/______</p>
            </div>
            <div class="signature-box">
              <div class="sign-line"></div>
              <p>ผู้จัดทำ (Authorized Signature)</p>
              <p>วันที่ (Date): ${today.toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })}</p>
            </div>
          </div>
        </div>
      </div>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <title>ใบเสนอราคา - ${formData.queueNumber}</title>
          <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;600;700&display=swap" rel="stylesheet">
          <style>
            @page { size: A4; margin: 0; }
            @media print { 
              body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; }
              .a4-page { border: none !important; box-shadow: none !important; margin: 0 !important; width: 100% !important; height: auto !important; }
            }
            body { 
              margin: 0; 
              padding: 20px; 
              background: #eee; 
              font-family: 'Sarabun', sans-serif; 
              color: #333;
            }
            .a4-page {
              background: white;
              width: 210mm;
              min-height: 297mm;
              margin: 0 auto;
              padding: 40px;
              box-sizing: border-box;
              box-shadow: 0 0 10px rgba(0,0,0,0.1);
              position: relative;
            }
            
            /* Header */
            .header { display: flex; justify-content: space-between; margin-bottom: 20px; }
            .company-info p { margin: 2px 0; font-size: 14px; color: #555; }
            .logo-area { display: flex; items-center; gap: 10px; margin-bottom: 10px; }
            .company-name { margin: 0; font-size: 20px; color: #2563eb; font-weight: bold; }
            
            .document-info { text-align: right; }
            .doc-title { margin: 0; font-size: 24px; font-weight: bold; color: #333; }
            .doc-subtitle { margin: 0 0 10px 0; font-size: 14px; color: #888; letter-spacing: 2px; }
            .meta-table { float: right; font-size: 14px; }
            .meta-table th { text-align: right; padding-right: 10px; color: #666; }
            .meta-table td { font-weight: 600; }

            .divider { height: 2px; background: #2563eb; margin-bottom: 30px; }

            /* Customer Info */
            .customer-section { display: flex; justify-content: space-between; margin-bottom: 30px; gap: 40px; }
            .customer-section h3 { font-size: 16px; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 10px; color: #2563eb; }
            .bill-to, .device-info { flex: 1; }
            .customer-section p { margin: 5px 0; font-size: 14px; }

            /* Table */
            .items-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            .items-table th { background: #f1f5f9; padding: 10px; border: 1px solid #e2e8f0; font-size: 12px; font-weight: bold; color: #475569; }
            .items-table td { padding: 12px 10px; border: 1px solid #e2e8f0; font-size: 14px; vertical-align: top; }
            .grand-total td { background: #2563eb; color: white; border-color: #2563eb; }

            /* Footer */
            .footer-section { margin-top: 50px; page-break-inside: avoid; }
            .terms { margin-bottom: 40px; font-size: 12px; color: #666; }
            .terms h3 { margin: 0 0 5px 0; font-weight: bold; color: #333; }
            .terms ol { margin: 0; padding-left: 20px; }
            
            .signatures { display: flex; justify-content: space-between; gap: 50px; }
            .signature-box { flex: 1; text-align: center; }
            .sign-line { border-bottom: 1px solid #ccc; height: 40px; margin-bottom: 10px; }
            .signature-box p { margin: 2px 0; font-size: 12px; color: #555; }
          </style>
        </head>
        <body>
          ${printContent}
          <script>
            window.onload = function() {
              window.print();
              setTimeout(() => window.close(), 1000);
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Unified Handler for Quote Actions
  const handleQuoteAction = async (formData, action) => {
    setIsSendingEmail(true);
    try {
      // 1. Save Quote First
      const quoteId = await saveQuoteToFirestore(formData);

      // 2. Perform Action
      if (action === 'email') {
        if (!selectedRequest.userEmail) {
          throw new Error('ไม่พบอีเมลลูกค้า');
        }

        await sendEmailNotification({
          customerEmail: selectedRequest.userEmail,
          customerName: selectedRequest.userName,
          queueNumber: formData.queueNumber,
          repairDetails: formData.repairDetails,
          price: parseFloat(formData.price),
          estimatedDays: parseInt(formData.estimatedDays),
          notes: formData.notes || ""
        });

        Swal.fire({
          icon: "success",
          title: "ส่งเรียบร้อย",
          text: `ใบเสนอราคาถูกส่งไปยัง ${selectedRequest.userEmail} แล้ว`,
          timer: 3000,
          showConfirmButton: false
        });

      } else if (action === 'print') {
        printQuoteDocument(formData);

        Swal.fire({
          icon: "success",
          title: "บันทึกเรียบร้อย",
          text: "บันทึกใบเสนอราคาและเปิดหน้าต่างพิมพ์แล้ว",
          timer: 2000,
          showConfirmButton: false
        });
      }

      setShowQuoteModal(false);

    } catch (error) {
      console.error("Error processing quote:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: error.message || "ไม่สามารถดำเนินการได้",
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  // ลบคำขอซ่อม (เพิ่ม confirmation ที่ดีขึ้น)
  const handleDeleteRequest = async (id) => {
    const request = repairRequests.find(r => r.id === id);

    Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      html: `
        <div class="text-left">
          <p><strong>คุณกำลังจะลบคำขอซ่อมนี้:</strong></p>
          <div class="bg-gray-100 p-3 rounded mt-2">
            <p><strong>ลูกค้า:</strong> ${request?.userName}</p>
            <p><strong>รายละเอียด:</strong> ${request?.description}</p>
            <p><strong>สถานะ:</strong> ${request?.status}</p>
          </div>
          <p class="text-red-600 mt-3"><strong>ข้อมูลนี้จะไม่สามารถกู้คืนได้!</strong></p>
        </div>
      `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "ใช่, ลบเลย!",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await deleteDoc(doc(db, "repairRequests", id));

          const updatedRequests = repairRequests.filter(
            (request) => request.id !== id
          );
          setRepairRequests(updatedRequests);

          const totalPagesAfterDelete = Math.ceil(
            updatedRequests.length / requestsPerPage
          );
          if (currentPage > totalPagesAfterDelete && currentPage > 1) {
            setCurrentPage(totalPagesAfterDelete);
          }

          Swal.fire({
            icon: "success",
            title: "ลบสำเร็จ",
            text: "คำขอซ่อมถูกลบเรียบร้อยแล้ว",
            timer: 2000,
            showConfirmButton: false
          });
        } catch (error) {
          console.error("Error deleting request:", error);
          Swal.fire({
            icon: "error",
            title: "เกิดข้อผิดพลาด",
            text: "ไม่สามารถลบคำขอซ่อมได้",
          });
        }
      }
    });
  };

  // Pagination
  const indexOfLastRequest = currentPage * requestsPerPage;
  const indexOfFirstRequest = indexOfLastRequest - requestsPerPage;
  const currentRequests = repairRequests.slice(
    indexOfFirstRequest,
    indexOfLastRequest
  );
  const totalPages = Math.ceil(repairRequests.length / requestsPerPage);
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <div className="text-gray-600">กำลังโหลดข้อมูล...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />

        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 flex-1 flex flex-col overflow-auto">
            {/* Header */}
            <div className="bg-white rounded-2xl shadow-lg p-4 mb-4 flex-shrink-0">
              <div className="flex justify-between items-center mb-4">
                <h1 className="text-2xl font-bold text-gray-800">
                  ระบบจัดการคำขอซ่อม
                </h1>
                <div className="flex items-center space-x-4">
                  <div className="bg-blue-100 text-blue-800 py-1 px-3 rounded-full text-sm font-medium">
                    Technician
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl p-4 text-white">
                <p className="text-xl mb-1">จัดการคำขอซ่อมและใบเสนอราคา</p>
                <p className="opacity-80 text-sm">
                  คุณสามารถดู อัปเดตสถานะ และส่งใบเสนอราคาทางอีเมลได้ที่นี่
                </p>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">คำขอทั้งหมด</h3>
                <p className="text-2xl font-bold">{repairRequests.length}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">รอใบเสนอราคา</h3>
                <p className="text-2xl font-bold text-orange-500">
                  {repairRequests.filter((r) => r.status === "pending").length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">ส่งใบเสนอราคาแล้ว</h3>
                <p className="text-2xl font-bold text-blue-500">
                  {repairRequests.filter((r) => r.status === "quoted").length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">เสร็จสิ้น</h3>
                <p className="text-2xl font-bold text-green-500">
                  {repairRequests.filter((r) => r.status === "completed").length}
                </p>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl shadow-lg flex-1 flex flex-col">
              <div className="p-4 border-b">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-semibold">รายการคำขอซ่อม</h2>
                  <div className="text-sm text-gray-500">
                    แสดง {indexOfFirstRequest + 1}-
                    {Math.min(indexOfLastRequest, repairRequests.length)} จาก{" "}
                    {repairRequests.length} รายการ
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">
                        ลำดับ
                      </th>
                      <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">
                        ลูกค้า
                      </th>
                      <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">
                        รายละเอียด
                      </th>
                      <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">
                        สถานะ
                      </th>
                      <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">
                        วันที่สร้าง
                      </th>
                      <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">
                        การดำเนินการ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentRequests.length > 0 ? (
                      currentRequests.map((request, index) => (
                        <tr
                          key={request.id}
                          className="border-b hover:bg-gray-50"
                        >
                          <td className="p-3">
                            {indexOfFirstRequest + index + 1}
                          </td>
                          <td className="p-3">
                            <div>
                              <div className="font-medium">{request.userName}</div>
                              {request.userEmail && (
                                <div className="text-sm text-gray-500 flex items-center gap-1">
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                  </svg>
                                  {request.userEmail}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-3">{request.description}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${request.status === "completed"
                                ? "bg-green-100 text-green-800"
                                : request.status === "in_progress"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : request.status === "quoted"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-orange-100 text-orange-800"
                                }`}
                            >
                              {request.status === "pending"
                                ? "รอดำเนินการ"
                                : request.status === "quoted"
                                  ? "ส่งใบเสนอราคาแล้ว"
                                  : request.status === "in_progress"
                                    ? "กำลังดำเนินการ"
                                    : request.status === "completed"
                                      ? "เสร็จสิ้น"
                                      : request.status}
                            </span>
                          </td>
                          <td className="p-3">
                            {request.createdAt
                              ? request.createdAt.toLocaleString("th-TH", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                              : "ไม่มีข้อมูลวันที่"}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-col space-y-2">
                              {/* Status Update */}
                              <select
                                value={request.status}
                                onChange={(e) =>
                                  handleUpdateStatus(request.id, e.target.value)
                                }
                                className="p-2 border rounded-lg bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                              >
                                <option value="pending">รอดำเนินการ</option>
                                <option value="quoted">ส่งใบเสนอราคาแล้ว</option>
                                <option value="in_progress">กำลังดำเนินการ</option>
                                <option value="completed">เสร็จสิ้น</option>
                              </select>

                              <div className="flex space-x-1">
                                {/* Create Quote Button */}
                                {request.status === "pending" && (
                                  <button
                                    onClick={() => handleCreateQuote(request)}
                                    className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600 flex items-center gap-1"
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    ใบเสนอราคา
                                  </button>
                                )}

                                {/* Delete Button */}
                                <button
                                  onClick={() => handleDeleteRequest(request.id)}
                                  className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
                                >
                                  ลบ
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan="6"
                          className="p-8 text-center text-gray-500"
                        >
                          <div className="flex flex-col items-center space-y-3">
                            <svg className="w-16 h-16 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <div>
                              <p className="text-lg font-medium text-gray-400">ไม่พบข้อมูลคำขอซ่อม</p>
                              <p className="text-sm text-gray-400">ยังไม่มีคำขอซ่อมในระบบ</p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Pagination */}
          <div className="p-4 border-t bg-white sticky bottom-0">
            <div className="flex justify-between items-center">
              <div className="text-sm text-gray-600">
                หน้า {currentPage} จาก {totalPages > 0 ? totalPages : 1}
              </div>

              <nav className="inline-flex rounded-md shadow">
                <button
                  onClick={() =>
                    paginate(currentPage > 1 ? currentPage - 1 : 1)
                  }
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-4 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  ก่อนหน้า
                </button>

                <button
                  onClick={() =>
                    paginate(
                      currentPage < totalPages ? currentPage + 1 : totalPages
                    )
                  }
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="relative inline-flex items-center px-4 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  ถัดไป
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>

      {/* Quote Modal */}
      <QuotationModal
        isOpen={showQuoteModal}
        onClose={() => setShowQuoteModal(false)}
        request={selectedRequest}
        onSave={handleQuoteAction}
        isSending={isSendingEmail}
      />
    </div>
  );
}