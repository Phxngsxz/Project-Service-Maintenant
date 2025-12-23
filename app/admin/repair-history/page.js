"use client";

import { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  updateDoc,
  doc,
  deleteDoc,
  getFirestore,
  onSnapshot,
  query,
  where,
  orderBy,
  addDoc,
} from "firebase/firestore";
import { app } from "../../firebaseConfig";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import Swal from "sweetalert2";
import AdminRepairStats from "../../components/AdminRepairStats";

export default function AdminRepairHistory() {
  const [repairRequests, setRepairRequests] = useState([]);
  const [repairQuotes, setRepairQuotes] = useState([]);
  const [repairMessages, setRepairMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const requestsPerPage = 15;
  const db = getFirestore(app);

  // ฟังก์ชันช่วย - ย้ายมาอยู่ข้างบน
  const getQuoteForRepair = (repairId) => {
    return repairQuotes.find(quote => quote.requestId === repairId);
  };

  const getUserInfo = (userId) => {
    return users.find(user => user.id === userId);
  };

  const getMessagesForRepair = (repairId) => {
    return repairMessages.filter(msg => msg.requestId === repairId);
  };

  // ดึงข้อมูลแบบ Real-time
  useEffect(() => {
    setIsLoading(true);

    // ดึงข้อมูลคำขอซ่อม
    const unsubscribeRequests = onSnapshot(
      collection(db, "repairRequests"),
      (querySnapshot) => {
        const requests = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          requests.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
            updatedAt: data.updatedAt?.toDate(),
            completedAt: data.completedAt?.toDate(),
          });
        });

        const sortedRequests = requests.sort((a, b) => {
          const dateA = a.completedAt || a.updatedAt || a.createdAt || new Date(0);
          const dateB = b.completedAt || b.updatedAt || b.createdAt || new Date(0);
          return dateB - dateA;
        });

        setRepairRequests(sortedRequests);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error fetching repair requests:", error);
        setIsLoading(false);
      }
    );

    // ดึงข้อมูลใบเสนอราคา
    const unsubscribeQuotes = onSnapshot(
      collection(db, "repairQuotes"),
      (querySnapshot) => {
        const quotes = [];
        querySnapshot.forEach((doc) => {
          quotes.push({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate(),
          });
        });
        setRepairQuotes(quotes);
      }
    );

    // ดึงข้อมูลข้อความ
    const unsubscribeMessages = onSnapshot(
      collection(db, "repairMessages"),
      (querySnapshot) => {
        const messages = [];
        querySnapshot.forEach((doc) => {
          messages.push({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate(),
          });
        });
        setRepairMessages(messages);
      }
    );

    // ดึงข้อมูลผู้ใช้
    const unsubscribeUsers = onSnapshot(
      collection(db, "users"),
      (querySnapshot) => {
        const usersData = [];
        querySnapshot.forEach((doc) => {
          usersData.push({
            id: doc.id,
            ...doc.data(),
          });
        });
        setUsers(usersData);
      }
    );

    return () => {
      unsubscribeRequests();
      unsubscribeQuotes();
      unsubscribeMessages();
      unsubscribeUsers();
    };
  }, [db]);

  // ฟิลเตอร์และค้นหา
  const filteredRequests = repairRequests.filter((request) => {
    const matchesFilter = filter === "all" || request.status === filter;

    const user = getUserInfo(request.userId);
    const matchesSearch =
      request.deviceType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.serialNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.queueNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user?.displayName?.toLowerCase().includes(searchTerm.toLowerCase());

    const now = new Date();
    const requestDate = request.completedAt || request.updatedAt || request.createdAt;
    let matchesDate = true;

    if (dateFilter === "week") {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      matchesDate = requestDate >= weekAgo;
    } else if (dateFilter === "month") {
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      matchesDate = requestDate >= monthAgo;
    } else if (dateFilter === "year") {
      const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      matchesDate = requestDate >= yearAgo;
    }

    return matchesFilter && matchesSearch && matchesDate;
  });

  // คำนวณข้อมูลสำหรับหน้าปัจจุบัน
  const indexOfLastRequest = currentPage * requestsPerPage;
  const indexOfFirstRequest = indexOfLastRequest - requestsPerPage;
  const currentRequests = filteredRequests.slice(
    indexOfFirstRequest,
    indexOfLastRequest
  );
  const totalPages = Math.ceil(filteredRequests.length / requestsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // สถานะและสี
  const statusOptions = [
    { value: "all", label: "ทั้งหมด" },
    { value: "pending", label: "รอดำเนินการ" },
    { value: "quoted", label: "ส่งใบเสนอราคาแล้ว" },
    { value: "approved", label: "อนุมัติแล้ว" },
    { value: "rejected", label: "ปฏิเสธ" },
    { value: "in_progress", label: "กำลังซ่อม" },
    { value: "completed", label: "เสร็จสิ้น" },
    { value: "cancelled", label: "ยกเลิก" },
  ];

  const statusColors = {
    pending: "bg-yellow-100 text-yellow-800 border-yellow-300",
    quoted: "bg-purple-100 text-purple-800 border-purple-300",
    approved: "bg-blue-100 text-blue-800 border-blue-300",
    rejected: "bg-red-100 text-red-800 border-red-300",
    in_progress: "bg-green-100 text-green-800 border-green-300",
    completed: "bg-emerald-100 text-emerald-800 border-emerald-300",
    cancelled: "bg-gray-100 text-gray-800 border-gray-300",
  };

  const statusLabels = {
    pending: "รอดำเนินการ",
    quoted: "ส่งใบเสนอราคาแล้ว",
    approved: "อนุมัติแล้ว",
    rejected: "ปฏิเสธ",
    in_progress: "กำลังซ่อม",
    completed: "เสร็จสิ้น",
    cancelled: "ยกเลิก",
  };

  // ฟังก์ชันอัปเดตสถานะ
  const handleUpdateStatus = async (id, newStatus) => {
    const result = await Swal.fire({
      title: 'ยืนยันการเปลี่ยนสถานะ',
      text: `เปลี่ยนสถานะเป็น "${statusLabels[newStatus]}" หรือไม่?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ยืนยัน',
      cancelButtonText: 'ยกเลิก'
    });

    if (result.isConfirmed) {
      try {
        const updateData = {
          status: newStatus,
          updatedAt: new Date(),
        };

        if (newStatus === "completed") {
          updateData.completedAt = new Date();
        }

        await updateDoc(doc(db, "repairRequests", id), updateData);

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
    }
  };

  // ฟังก์ชันลบคำขอ
  const handleDeleteRequest = async (id) => {
    const result = await Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "การลบจะส่งผลต่อข้อมูลทั้งหมดที่เกี่ยวข้อง!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "ใช่, ลบเลย!",
      cancelButtonText: "ยกเลิก",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "repairRequests", id));

        Swal.fire({
          icon: "success",
          title: "ลบสำเร็จ",
          text: "ลบคำขอซ่อมสำเร็จแล้ว",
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
  };

  // ฟังก์ชันแสดงรายละเอียด
  const showRepairDetails = (repair) => {
    setSelectedRepair(repair);
    setShowDetailsModal(true);
  };

  // ฟังก์ชันพิมพ์รายงานรวม
  const printSummaryReport = () => {
    const printWindow = window.open('', '_blank');
    const currentDate = new Date().toLocaleDateString('th-TH');

    const completedRepairs = repairRequests.filter(r => r.status === 'completed');
    const totalRevenue = completedRepairs.reduce((total, repair) => {
      const quote = getQuoteForRepair(repair.id);
      return total + (quote?.price || 0);
    }, 0);

    const statusStats = statusOptions.filter(s => s.value !== 'all').map(status => ({
      label: status.label,
      count: repairRequests.filter(r => r.status === status.value).length
    }));

    let htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>รายงานสรุปการซ่อม - เจ้าหน้าที่ช่าง Dashboard</title>
        <meta charset="utf-8">
        <style>
          @page { 
            size: A4; 
            margin: 15mm; 
          }
          body { 
            font-family: 'Sarabun', Arial, sans-serif; 
            margin: 0; 
            line-height: 1.3; 
            font-size: 12px;
          }
          .header { 
            text-align: center; 
            margin-bottom: 15px; 
            border-bottom: 2px solid #333; 
            padding-bottom: 10px; 
          }
          .header h1 { 
            color: #333; 
            margin: 0; 
            font-size: 18px; 
          }
          .header p { 
            margin: 2px 0; 
            font-size: 11px; 
          }
          .stats { 
            display: grid; 
            grid-template-columns: repeat(4, 1fr); 
            gap: 8px; 
            margin: 15px 0; 
          }
          .stat-card { 
            background: #f8f9fa; 
            padding: 10px; 
            border-radius: 4px; 
            text-align: center; 
            border: 1px solid #ddd; 
          }
          .stat-number { 
            font-size: 16px; 
            font-weight: bold; 
            color: #2563eb; 
          }
          .stat-label { 
            color: #6b7280; 
            margin-top: 2px; 
            font-size: 10px; 
          }
          .content-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
            margin-top: 15px;
          }
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin: 8px 0; 
            font-size: 10px;
          }
          th, td { 
            border: 1px solid #ddd; 
            padding: 4px 6px; 
            text-align: left; 
          }
          th { 
            background-color: #f8f9fa; 
            font-weight: bold; 
            font-size: 9px;
          }
          .status-completed { background-color: #dcfce7; }
          .status-pending { background-color: #fef3c7; }
          .status-rejected { background-color: #fee2e2; }
          .status-in_progress { background-color: #d1fae5; }
          h3 { 
            font-size: 13px; 
            margin: 10px 0 5px 0; 
            color: #333; 
          }
          .footer { 
            margin-top: 15px; 
            text-align: center; 
            color: #666; 
            font-size: 9px;
            border-top: 1px solid #ddd;
            padding-top: 8px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>รายงานสรุประบบการซ่อม</h1>
          <p>วันที่พิมพ์: ${currentDate} | ผู้ดูแลระบบ: เจ้าหน้าที่ช่าง Dashboard</p>
        </div>

        <div class="stats">
          <div class="stat-card">
            <div class="stat-number">${repairRequests.length}</div>
            <div class="stat-label">คำขอทั้งหมด</div>
          </div>
          <div class="stat-card">
            <div class="stat-number">${completedRepairs.length}</div>
            <div class="stat-label">ซ่อมเสร็จแล้ว</div>
          </div>
          <div class="stat-card">
            <div class="stat-number">${totalRevenue.toLocaleString()}</div>
            <div class="stat-label">รายได้รวม (บาท)</div>
          </div>
          <div class="stat-card">
            <div class="stat-number">${users.length}</div>
            <div class="stat-label">ผู้ใช้งานระบบ</div>
          </div>
        </div>

        <div class="content-grid">
          <div>
            <h3>สถิติตามสถานะ</h3>
            <table>
              <thead>
                <tr><th>สถานะ</th><th>จำนวน</th><th>%</th></tr>
              </thead>
              <tbody>
                ${statusStats.map(stat => `
                  <tr>
                    <td>${stat.label}</td>
                    <td>${stat.count}</td>
                    <td>${repairRequests.length > 0 ? ((stat.count / repairRequests.length) * 100).toFixed(1) : 0}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div>
            <h3>รายการซ่อมล่าสุด (5 อันดับแรก)</h3>
            <table>
              <thead>
                <tr>
                  <th>วันที่</th>
                  <th>คำขอ</th>
                  <th>อุปกรณ์</th>
                  <th>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                ${repairRequests.slice(0, 5).map(repair => {
      return `
                    <tr class="status-${repair.status}">
                      <td>${(repair.completedAt || repair.updatedAt || repair.createdAt)?.toLocaleDateString('th-TH') || '-'}</td>
                      <td>#${repair.queueNumber || repair.id.slice(0, 6).toUpperCase()}</td>
                      <td>${repair.deviceType}</td>
                      <td>${statusLabels[repair.status]}</td>
                    </tr>
                  `;
    }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="footer">
          <p>รายงานนี้ถูกสร้างโดยระบบจัดการซ่อมบำรุง - เจ้าหน้าที่ช่าง Dashboard | วันที่: ${currentDate}</p>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();

    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  // ฟังก์ชันพิมพ์รายละเอียดรายการเดียว
  const printSingleReport = (repair) => {
    const printWindow = window.open('', '_blank');
    const currentDate = new Date().toLocaleDateString('th-TH');
    const user = getUserInfo(repair.userId);
    const quote = getQuoteForRepair(repair.id);
    const messages = getMessagesForRepair(repair.id);

    let htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>รายละเอียดการซ่อม #${repair.queueNumber || repair.id.slice(0, 8).toUpperCase()}</title>
        <meta charset="utf-8">
        <style>
          @page { 
            size: A4; 
            margin: 20mm; 
          }
          body { 
            font-family: 'Sarabun', Arial, sans-serif; 
            margin: 0; 
            line-height: 1.5; 
            font-size: 14px;
          }
          .header { 
            text-align: center; 
            margin-bottom: 20px; 
            border-bottom: 2px solid #333; 
            padding-bottom: 15px; 
          }
          .header h1 { 
            color: #333; 
            margin: 0; 
            font-size: 20px; 
          }
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin: 20px 0;
          }
          .info-box {
            border: 1px solid #ddd;
            border-radius: 8px;
            padding: 15px;
            background: #f9f9f9;
          }
          .info-box h3 {
            margin: 0 0 10px 0;
            color: #333;
            font-size: 16px;
          }
          .info-row {
            margin: 8px 0;
          }
          .info-label {
            font-weight: bold;
            display: inline-block;
            width: 100px;
          }
          .status {
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
          }
          .status-completed { background: #dcfce7; color: #166534; }
          .status-pending { background: #fef3c7; color: #92400e; }
          .status-rejected { background: #fee2e2; color: #dc2626; }
          .status-in_progress { background: #d1fae5; color: #065f46; }
          .status-approved { background: #dbeafe; color: #1e40af; }
          .status-quoted { background: #f3e8ff; color: #7c3aed; }
          .full-width {
            grid-column: 1 / -1;
          }
          .description {
            background: white;
            padding: 15px;
            border-radius: 8px;
            border: 1px solid #ddd;
            margin-top: 10px;
          }
          .footer {
            margin-top: 30px;
            text-align: center;
            font-size: 12px;
            color: #666;
            border-top: 1px solid #ddd;
            padding-top: 15px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>รายละเอียดการซ่อม</h1>
          <p>หมายเลขคำขอ: #${repair.queueNumber || repair.id.slice(0, 8).toUpperCase()}</p>
          <p>วันที่พิมพ์: ${currentDate}</p>
        </div>

        <div class="info-grid">
          <div class="info-box">
            <h3>ข้อมูลลูกค้า</h3>
            <div class="info-row">
              <span class="info-label">ชื่อ:</span>
              ${user?.displayName || 'ไม่ระบุ'}
            </div>
            <div class="info-row">
              <span class="info-label">อีเมล:</span>
              ${user?.email || 'ไม่ระบุ'}
            </div>
            <div class="info-row">
              <span class="info-label">เบอร์โทร:</span>
              ${user?.phone || 'ไม่ระบุ'}
            </div>
          </div>

          <div class="info-box">
            <h3>ข้อมูลอุปกรณ์</h3>
            <div class="info-row">
              <span class="info-label">ประเภท:</span>
              ${repair.deviceType}
            </div>
            <div class="info-row">
              <span class="info-label">รุ่น:</span>
              ${repair.model || 'ไม่ระบุ'}
            </div>
            <div class="info-row">
              <span class="info-label">Serial:</span>
              ${repair.serialNumber || 'ไม่ระบุ'}
            </div>
            <div class="info-row">
              <span class="info-label">สภาพ:</span>
              ${repair.condition || 'ไม่ระบุ'}
            </div>
          </div>

          <div class="info-box">
            <h3>สถานะและวันที่</h3>
            <div class="info-row">
              <span class="info-label">สถานะ:</span>
              <span class="status status-${repair.status}">${statusLabels[repair.status]}</span>
            </div>
            <div class="info-row">
              <span class="info-label">วันที่สร้าง:</span>
              ${repair.createdAt?.toLocaleDateString('th-TH') || '-'}
            </div>
            ${repair.completedAt ? `
            <div class="info-row">
              <span class="info-label">วันที่เสร็จ:</span>
              ${repair.completedAt.toLocaleDateString('th-TH')}
            </div>
            ` : ''}
          </div>

          ${quote ? `
          <div class="info-box">
            <h3>ใบเสนอราคา</h3>
            <div class="info-row">
              <span class="info-label">ราคา:</span>
              <strong>${quote.price.toLocaleString()} บาท</strong>
            </div>
            <div class="info-row">
              <span class="info-label">ระยะเวลา:</span>
              ${quote.estimatedDays} วันทำการ
            </div>
            <div class="info-row">
              <span class="info-label">วันที่ส่ง:</span>
              ${quote.createdAt?.toLocaleDateString('th-TH') || '-'}
            </div>
          </div>
          ` : ''}

          <div class="info-box full-width">
            <h3>ปัญหาที่รายงาน</h3>
            <div class="description">
              ${repair.description || 'ไม่มีรายละเอียด'}
            </div>
          </div>

          ${quote && quote.repairDetails ? `
          <div class="info-box full-width">
            <h3>รายละเอียดการซ่อม</h3>
            <div class="description">
              ${quote.repairDetails}
            </div>
          </div>
          ` : ''}
        </div>

        <div class="footer">
          <p>รายงานนี้ถูกสร้างโดยระบบจัดการซ่อมบำรุง - เจ้าหน้าที่ช่าง Dashboard</p>
          <p>วันที่: ${currentDate}</p>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();

    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  // ฟังก์ชันส่งข้อความถึงลูกค้า
  const sendMessageToCustomer = async (repairId, userId) => {
    const result = await Swal.fire({
      title: 'ส่งข้อความถึงลูกค้า',
      html: `
        <div class="text-left">
          <textarea 
            id="adminMessage" 
            placeholder="พิมพ์ข้อความที่ต้องการส่งถึงลูกค้า..." 
            class="w-full p-3 border border-gray-300 rounded-lg"
            rows="4"
          ></textarea>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'ส่งข้อความ',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => {
        const message = document.getElementById('adminMessage').value;
        if (!message.trim()) {
          Swal.showValidationMessage('กรุณาพิมพ์ข้อความ');
          return false;
        }
        return message.trim();
      }
    });

    if (result.isConfirmed) {
      try {
        await addDoc(collection(db, "repairMessages"), {
          requestId: repairId,
          userId: userId,
          message: result.value,
          senderType: 'technician',
          senderName: 'ผู้ดูแลระบบ',
          createdAt: new Date(),
          isRead: false,
        });

        Swal.fire({
          icon: "success",
          title: "ส่งข้อความสำเร็จ",
          text: "ข้อความถูกส่งถึงลูกค้าแล้ว",
          timer: 2000,
          showConfirmButton: false
        });
      } catch (error) {
        console.error("Error sending message:", error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถส่งข้อความได้",
        });
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />

        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-6 flex-1 flex flex-col overflow-auto">
            {/* Header */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-bold text-gray-800 mb-2">ประวัติการซ่อม - เจ้าหน้าที่ช่าง</h1>
                  <p className="text-gray-600">จัดการและติดตามประวัติการซ่อมทั้งหมดในระบบ</p>
                </div>
                <div className="flex items-center space-x-3 mt-4 lg:mt-0">
                  <button
                    onClick={() => setShowStatsModal(true)}
                    className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
                  >
                    <i className="fas fa-chart-bar mr-2"></i>
                    กราฟสถิติ
                  </button>
                  <button
                    onClick={printSummaryReport}
                    className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
                  >
                    <i className="fas fa-print mr-2"></i>
                    รายงานสรุป
                  </button>
                  <div className="bg-emerald-100 text-emerald-800 py-2 px-4 rounded-full text-sm font-medium">
                    {filteredRequests.length} รายการ
                  </div>
                </div>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">{repairRequests.length}</div>
                      <div className="text-sm opacity-90">คำขอทั้งหมด</div>
                    </div>
                    <i className="fas fa-list text-3xl opacity-80"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.filter(r => r.status === "completed").length}
                      </div>
                      <div className="text-sm opacity-90">เสร็จสิ้น</div>
                    </div>
                    <i className="fas fa-check-circle text-3xl opacity-80"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.filter(r => r.status === "pending" || r.status === "quoted").length}
                      </div>
                      <div className="text-sm opacity-90">รอดำเนินการ</div>
                    </div>
                    <i className="fas fa-clock text-3xl opacity-80"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.filter(r => r.status === "in_progress").length}
                      </div>
                      <div className="text-sm opacity-90">กำลังซ่อม</div>
                    </div>
                    <i className="fas fa-wrench text-3xl opacity-80"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.reduce((total, repair) => {
                          const quote = getQuoteForRepair(repair.id);
                          return total + (quote?.price || 0);
                        }, 0).toLocaleString()}
                      </div>
                      <div className="text-sm opacity-90">รายได้รวม (บาท)</div>
                    </div>
                    <i className="fas fa-dollar-sign text-3xl opacity-80"></i>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative">
                  <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                  <input
                    type="text"
                    placeholder="ค้นหา..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">ทุกช่วงเวลา</option>
                  <option value="week">7 วันล่าสุด</option>
                  <option value="month">30 วันล่าสุด</option>
                  <option value="year">1 ปีล่าสุด</option>
                </select>

                <button
                  onClick={() => {
                    setSearchTerm("");
                    setFilter("all");
                    setDateFilter("all");
                    setCurrentPage(1);
                  }}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center justify-center transition-colors"
                >
                  <i className="fas fa-refresh mr-2"></i>
                  รีเซ็ต
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
              {currentRequests.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-16">
                  <div className="text-center">
                    <div className="w-24 h-24 bg-gray-300 rounded-full flex items-center justify-center mx-auto mb-6">
                      <i className="fas fa-database text-white text-3xl"></i>
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">ไม่พบข้อมูล</h3>
                    <p className="text-gray-600">ไม่มีรายการที่ตรงกับเงื่อนไขที่เลือก</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                        <tr>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">วันที่</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">คำขอ</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">ลูกค้า</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">อุปกรณ์</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">สถานะ</th>
                          <th className="text-right py-4 px-6 font-semibold text-gray-700">ค่าซ่อม</th>
                          <th className="text-center py-4 px-6 font-semibold text-gray-700">ข้อความ</th>
                          <th className="text-center py-4 px-6 font-semibold text-gray-700">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {currentRequests.map((repair) => {
                          const quote = getQuoteForRepair(repair.id);
                          const user = getUserInfo(repair.userId);
                          const messages = getMessagesForRepair(repair.id);
                          const hasUnreadMessages = messages.some(msg =>
                            msg.senderType === 'customer' && !msg.isRead
                          );

                          return (
                            <tr key={repair.id} className="hover:bg-gray-50 transition-colors">
                              <td className="py-4 px-6">
                                <div className="text-sm font-medium text-gray-900">
                                  {(repair.completedAt || repair.updatedAt || repair.createdAt)?.toLocaleDateString('th-TH', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric'
                                  }) || '-'}
                                </div>
                                <div className="text-xs text-gray-500">
                                  {(repair.completedAt || repair.updatedAt || repair.createdAt)?.toLocaleTimeString('th-TH', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  }) || ''}
                                </div>
                              </td>

                              <td className="py-4 px-6">
                                <div className="flex items-center">
                                  <div className={`w-3 h-3 rounded-full mr-3 ${repair.status === 'completed' ? 'bg-emerald-400' :
                                    repair.status === 'in_progress' ? 'bg-green-400' :
                                      repair.status === 'approved' ? 'bg-blue-400' :
                                        repair.status === 'quoted' ? 'bg-purple-400' :
                                          repair.status === 'rejected' ? 'bg-red-400' :
                                            repair.status === 'cancelled' ? 'bg-gray-400' :
                                              'bg-yellow-400'
                                    }`}></div>
                                  <div>
                                    <div className="font-bold text-gray-900">
                                      #{repair.queueNumber || repair.id.slice(0, 8).toUpperCase()}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      สร้าง: {repair.createdAt?.toLocaleDateString('th-TH')}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-6">
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {user?.displayName || 'ไม่ระบุ'}
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    {user?.email || 'ไม่ระบุ'}
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-6">
                                <div>
                                  <div className="font-medium text-gray-900">{repair.deviceType}</div>
                                  <div className="text-sm text-gray-600">{repair.model || 'ไม่ระบุรุ่น'}</div>
                                  {repair.serialNumber && (
                                    <div className="text-xs font-mono bg-gray-100 px-1 rounded mt-1">
                                      {repair.serialNumber}
                                    </div>
                                  )}
                                </div>
                              </td>

                              <td className="py-4 px-6">
                                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${statusColors[repair.status]}`}>
                                  {statusLabels[repair.status]}
                                </span>
                              </td>

                              <td className="py-4 px-6 text-right">
                                {quote ? (
                                  <div className={`font-bold ${repair.status === 'rejected' ? 'text-gray-500 line-through' : 'text-emerald-600'}`}>
                                    {quote.price.toLocaleString()}
                                  </div>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>

                              <td className="py-4 px-6 text-center">
                                <div className="flex items-center justify-center">
                                  <span className="text-sm text-gray-600 mr-2">{messages.length}</span>
                                  {hasUnreadMessages && (
                                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" title="มีข้อความใหม่"></span>
                                  )}
                                </div>
                              </td>

                              <td className="py-4 px-6">
                                <div className="flex items-center justify-center space-x-1">
                                  <button
                                    onClick={() => showRepairDetails(repair)}
                                    className="bg-blue-100 text-blue-700 hover:bg-blue-200 px-2 py-1 rounded text-xs transition-colors"
                                    title="ดูรายละเอียด"
                                  >
                                    <i className="fas fa-eye"></i> ดูรายละเอียด
                                  </button>

                                  <button
                                    onClick={() => sendMessageToCustomer(repair.id, repair.userId)}
                                    className="bg-green-100 text-green-700 hover:bg-green-200 px-2 py-1 rounded text-xs transition-colors relative"
                                    title="ส่งข้อความ"
                                  >
                                    <i className="fas fa-comment"></i> ส่งข้อความ
                                    {hasUnreadMessages && (
                                      <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                                    )}
                                  </button>

                                  <button
                                    onClick={() => printSingleReport(repair)}
                                    className="bg-yellow-100 text-yellow-700 hover:bg-yellow-200 px-2 py-1 rounded text-xs transition-colors"
                                    title="พิมพ์รายละเอียด"
                                  >
                                    <i className="fas fa-print"></i> พิมพ์รายละเอียด
                                  </button>

                                  <div className="relative group">
                                    <button
                                      className="bg-purple-100 text-purple-700 hover:bg-purple-200 px-2 py-1 rounded text-xs transition-colors"
                                      title="เปลี่ยนสถานะ"
                                    >
                                      <i className="fas fa-edit"></i> เปลี่ยนสถานะ
                                    </button>

                                    <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
                                      <div className="py-1">
                                        {statusOptions.filter(s => s.value !== 'all' && s.value !== repair.status).map((status) => (
                                          <button
                                            key={status.value}
                                            onClick={() => handleUpdateStatus(repair.id, status.value)}
                                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center"
                                          >
                                            <i className="fas fa-arrow-right mr-2 text-xs"></i>
                                            {status.label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    onClick={() => handleDeleteRequest(repair.id)}
                                    className="bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded text-xs transition-colors"
                                    title="ลบคำขอ"
                                  >
                                    <i className="fas fa-trash"></i> ลบคำขอ
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-700">
                          แสดง {indexOfFirstRequest + 1} ถึง {Math.min(indexOfLastRequest, filteredRequests.length)} จาก {filteredRequests.length} รายการ
                        </div>

                        <div className="flex space-x-1">
                          <button
                            onClick={() => paginate(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="px-3 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            ก่อนหน้า
                          </button>

                          {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                            const page = currentPage <= 3 ? i + 1 : currentPage - 2 + i;
                            if (page > totalPages) return null;

                            return (
                              <button
                                key={page}
                                onClick={() => paginate(page)}
                                className={`px-3 py-1 text-sm border rounded ${currentPage === page
                                  ? 'bg-blue-500 text-white border-blue-500'
                                  : 'bg-white border-gray-300 hover:bg-gray-50'
                                  }`}
                              >
                                {page}
                              </button>
                            );
                          })}

                          <button
                            onClick={() => paginate(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="px-3 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            ถัดไป
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Details Modal */}
      {showDetailsModal && selectedRepair && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-auto shadow-2xl">
            <div className="p-6 border-b bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-xl">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold">
                    รายละเอียดการซ่อม #{selectedRepair.queueNumber || selectedRepair.id.slice(0, 8).toUpperCase()}
                  </h2>
                  <p className="text-sm opacity-90">
                    ลูกค้า: {getUserInfo(selectedRepair.userId)?.displayName || getUserInfo(selectedRepair.userId)?.email || 'ไม่ระบุ'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    setSelectedRepair(null);
                  }}
                  className="text-blue-100 hover:text-white p-2 rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* ข้อมูลลูกค้า */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h3 className="font-bold text-green-800 mb-3 flex items-center">
                    <i className="fas fa-user mr-2"></i>
                    ข้อมูลลูกค้า
                  </h3>
                  {(() => {
                    const user = getUserInfo(selectedRepair.userId);
                    return (
                      <div className="space-y-2">
                        <div>
                          <span className="font-medium text-gray-700">ชื่อ:</span>
                          <div className="text-gray-900">{user?.displayName || 'ไม่ระบุ'}</div>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">อีเมล:</span>
                          <div className="text-gray-900">{user?.email || 'ไม่ระบุ'}</div>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">เบอร์โทร:</span>
                          <div className="text-gray-900">{user?.phone || 'ไม่ระบุ'}</div>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">สมัครสมาชิก:</span>
                          <div className="text-gray-900">
                            {user?.createdAt ? new Date(user.createdAt.seconds * 1000).toLocaleDateString('th-TH') : 'ไม่ระบุ'}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* ข้อมูลอุปกรณ์ */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h3 className="font-bold text-blue-800 mb-3 flex items-center">
                    <i className="fas fa-laptop mr-2"></i>
                    ข้อมูลอุปกรณ์
                  </h3>
                  <div className="space-y-2">
                    <div>
                      <span className="font-medium text-gray-700">ประเภท:</span>
                      <div className="text-gray-900">{selectedRepair.deviceType}</div>
                    </div>
                    <div>
                      <span className="font-medium text-gray-700">รุ่น:</span>
                      <div className="text-gray-900">{selectedRepair.model || 'ไม่ระบุ'}</div>
                    </div>
                    <div>
                      <span className="font-medium text-gray-700">Serial Number:</span>
                      <div className="font-mono text-sm bg-white px-2 py-1 rounded border">
                        {selectedRepair.serialNumber || 'ไม่ระบุ'}
                      </div>
                    </div>
                    <div>
                      <span className="font-medium text-gray-700">สภาพภายนอก:</span>
                      <div className="text-gray-900">{selectedRepair.condition || 'ไม่ระบุ'}</div>
                    </div>
                  </div>
                </div>

                {/* ปัญหาที่รายงาน */}
                <div className="lg:col-span-2 bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <h3 className="font-bold text-orange-800 mb-3 flex items-center">
                    <i className="fas fa-exclamation-triangle mr-2"></i>
                    ปัญหาที่รายงาน
                  </h3>
                  <p className="text-gray-700 leading-relaxed bg-white p-3 rounded border">
                    {selectedRepair.description || 'ไม่มีรายละเอียด'}
                  </p>
                </div>

                {/* ใบเสนอราคา */}
                {(() => {
                  const quote = getQuoteForRepair(selectedRepair.id);
                  if (quote) {
                    return (
                      <div className="lg:col-span-2 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                        <h3 className="font-bold text-emerald-800 mb-3 flex items-center">
                          <i className="fas fa-file-invoice-dollar mr-2"></i>
                          ใบเสนอราคา
                        </h3>
                        <div className="grid grid-cols-3 gap-4 mb-4">
                          <div>
                            <span className="font-medium text-gray-700">ราคา:</span>
                            <div className="text-2xl font-bold text-emerald-600">
                              {quote.price.toLocaleString()} บาท
                            </div>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">ระยะเวลา:</span>
                            <div className="text-gray-900">{quote.estimatedDays} วันทำการ</div>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">วันที่ส่ง:</span>
                            <div className="text-gray-900">
                              {quote.createdAt?.toLocaleDateString('th-TH') || 'ไม่ระบุ'}
                            </div>
                          </div>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">รายละเอียดการซ่อม:</span>
                          <div className="bg-white p-3 rounded border mt-1">
                            {quote.repairDetails || 'ไม่มีรายละเอียด'}
                          </div>
                        </div>
                        {selectedRepair.status === 'rejected' && selectedRepair.rejectionReason && (
                          <div className="mt-3 p-3 bg-red-100 border border-red-200 rounded">
                            <strong className="text-red-700">เหตุผลการปฏิเสธ:</strong> {selectedRepair.rejectionReason}
                            {selectedRepair.rejectionNote && (
                              <div><strong>หมายเหตุ:</strong> {selectedRepair.rejectionNote}</div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* การสื่อสาร */}
                {(() => {
                  const messages = getMessagesForRepair(selectedRepair.id);
                  if (messages.length > 0) {
                    return (
                      <div className="lg:col-span-2 bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <h3 className="font-bold text-gray-800 mb-3 flex items-center">
                          <i className="fas fa-comments mr-2"></i>
                          ประวัติการสื่อสาร ({messages.length} ข้อความ)
                        </h3>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {messages.slice(-10).map((msg, index) => (
                            <div key={index} className={`p-3 rounded border ${msg.senderType === 'technician'
                              ? 'bg-blue-50 border-blue-200'
                              : 'bg-green-50 border-green-200'
                              }`}>
                              <div className="flex justify-between text-xs text-gray-600 mb-1">
                                <span><strong>{msg.senderName}</strong> ({msg.senderType === 'technician' ? 'ช่าง' : 'ลูกค้า'})</span>
                                <span>{msg.createdAt?.toLocaleString('th-TH') || ''}</span>
                              </div>
                              <p className="text-sm text-gray-800">{msg.message}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3 pt-6 border-t mt-6">
                <button
                  onClick={() => sendMessageToCustomer(selectedRepair.id, selectedRepair.userId)}
                  className="bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg flex items-center transition-colors"
                >
                  <i className="fas fa-comment mr-2"></i>
                  ส่งข้อความ
                </button>

                <div className="relative group">
                  <button className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg flex items-center transition-colors">
                    <i className="fas fa-edit mr-2"></i>
                    เปลี่ยนสถานะ
                  </button>

                  <div className="absolute bottom-full mb-1 left-0 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
                    <div className="py-1">
                      {statusOptions.filter(s => s.value !== 'all' && s.value !== selectedRepair.status).map((status) => (
                        <button
                          key={status.value}
                          onClick={() => {
                            handleUpdateStatus(selectedRepair.id, status.value);
                            setShowDetailsModal(false);
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        >
                          {status.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteRequest(selectedRepair.id)}
                  className="bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg flex items-center transition-colors"
                >
                  <i className="fas fa-trash mr-2"></i>
                  ลบคำขอ
                </button>

                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    setSelectedRepair(null);
                  }}
                  className="bg-gray-500 hover:bg-gray-600 text-white py-2 px-4 rounded-lg flex items-center transition-colors ml-auto"
                >
                  <i className="fas fa-times mr-2"></i>
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Statistics Modal */}
      <AdminRepairStats
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        repairRequests={repairRequests}
        repairQuotes={repairQuotes}
      />
    </div >
  );
}