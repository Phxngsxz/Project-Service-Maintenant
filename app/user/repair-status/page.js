"use client";
import { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { app, auth } from "../../firebaseConfig";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import ChatModal from "../../components/ChatModal";
import Swal from "sweetalert2";
import { useAuthState } from "react-firebase-hooks/auth";

export default function RepairTrackingSystem() {
  const [user, loadingAuth] = useAuthState(auth);
  const [repairs, setRepairs] = useState([]);
  const [repairMessages, setRepairMessages] = useState([]);
  const [repairQuotes, setRepairQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [showChatModal, setShowChatModal] = useState(false);
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    if (!user && !loadingAuth) {
      setLoading(false);
      return;
    }

    if (loadingAuth) return;

    const initializeAndFetchData = async () => {
      try {
        const firestore = getFirestore(app);

        // Fetch repairRequests
        const repairsQuery = query(
          collection(firestore, "repairRequests"),
          where("userId", "==", user.uid)
        );

        const unsubscribeRepairs = onSnapshot(
          repairsQuery,
          (querySnapshot) => {
            const repairsData = [];
            querySnapshot.forEach((docSnap) => {
              repairsData.push({
                id: docSnap.id,
                ...docSnap.data(),
                createdAt: docSnap.data().createdAt?.toDate(),
                updatedAt: docSnap.data().updatedAt?.toDate(),
              });
            });

            repairsData.sort((a, b) => {
              if (!a.createdAt || !b.createdAt) return 0;
              return b.createdAt - a.createdAt;
            });

            setRepairs(repairsData);
          },
          (error) => {
            console.error("Error fetching repairs:", error);
            Swal.fire({
              icon: "error",
              title: "เกิดข้อผิดพลาด",
              text: "ไม่สามารถโหลดข้อมูลการซ่อมได้",
            });
          }
        );

        // Fetch messages
        const messagesQuery = query(
          collection(firestore, "repairMessages"),
          where("userId", "==", user.uid)
        );

        const unsubscribeMessages = onSnapshot(
          messagesQuery,
          (querySnapshot) => {
            const messagesData = [];
            querySnapshot.forEach((docSnap) => {
              messagesData.push({
                id: docSnap.id,
                ...docSnap.data(),
                createdAt: docSnap.data().createdAt?.toDate(),
              });
            });

            messagesData.sort((a, b) => {
              if (!a.createdAt || !b.createdAt) return 0;
              return a.createdAt - b.createdAt;
            });

            setRepairMessages(messagesData);
          },
          (error) => {
            console.error("Error fetching messages:", error);
          }
        );

        // Fetch quotes
        const quotesQuery = collection(firestore, "repairQuotes");
        const unsubscribeQuotes = onSnapshot(
          quotesQuery,
          (querySnapshot) => {
            const quotesData = [];
            querySnapshot.forEach((docSnap) => {
              const data = docSnap.data();
              quotesData.push({
                id: docSnap.id,
                ...data,
                createdAt: data.createdAt?.toDate(),
              });
            });
            setRepairQuotes(quotesData);
            setLoading(false);
          },
          (error) => {
            console.error("Error fetching quotes:", error);
            setLoading(false);
          }
        );

        return () => {
          unsubscribeRepairs();
          unsubscribeMessages();
          unsubscribeQuotes();
        };

      } catch (error) {
        console.error("Error initializing Firestore:", error);
        setLoading(false);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถเชื่อมต่อฐานข้อมูลได้",
        });
      }
    };

    let cleanup;
    initializeAndFetchData().then((cleanupFunction) => {
      cleanup = cleanupFunction;
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, [user, loadingAuth]);

  const statusOptions = [
    { value: "all", label: "ทั้งหมด", icon: "fas fa-list" },
    { value: "pending", label: "รอดำเนินการ", icon: "fas fa-clock" },
    { value: "quoted", label: "ส่งใบเสนอราคาแล้ว", icon: "fas fa-file-invoice-dollar" },
    { value: "approved", label: "อนุมัติแล้ว", icon: "fas fa-check-circle" },
    { value: "rejected", label: "ปฏิเสธใบเสนอราคา", icon: "fas fa-times-circle" },
    { value: "in_progress", label: "กำลังซ่อม", icon: "fas fa-wrench" },
    { value: "completed", label: "เสร็จสิ้น", icon: "fas fa-check-double" },
    { value: "cancelled", label: "ยกเลิก", icon: "fas fa-ban" },
  ];

  const filteredRepairs =
    filter === "all"
      ? repairs
      : repairs.filter((repair) => repair.status === filter);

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
    rejected: "ปฏิเสธใบเสนอราคา",
    in_progress: "กำลังซ่อม",
    completed: "เสร็จสิ้น",
    cancelled: "ยกเลิก",
  };

  const getQuoteForRepair = (repairId) => {
    return repairQuotes.find(quote => quote.requestId === repairId);
  };

  const getMessagesForRepair = (repairId) => {
    return repairMessages
      .filter(msg => msg.requestId === repairId)
      .sort((a, b) => {
        if (!a.createdAt || !b.createdAt) return 0;
        return a.createdAt - b.createdAt;
      });
  };

  const hasNewMessages = (repairId) => {
    const messages = getMessagesForRepair(repairId);
    return messages.some(msg =>
      msg.senderType === 'technician' &&
      new Date() - msg.createdAt < 24 * 60 * 60 * 1000
    );
  };

  const sendMessage = async (messageText) => {
    if (!messageText.trim() || !selectedRepair || sendingMessage) return;

    setSendingMessage(true);
    try {
      const firestore = getFirestore(app);

      await addDoc(collection(firestore, "repairMessages"), {
        requestId: selectedRepair.id,
        userId: user.uid,
        message: messageText.trim(),
        senderType: 'customer',
        senderName: user.displayName || user.email,
        createdAt: new Date(),
        isRead: false,
      });

    } catch (error) {
      console.error("Error sending message:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ไม่สามารถส่งข้อความได้ กรุณาลองใหม่อีกครั้ง",
        confirmButtonColor: '#EF4444'
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const approveQuote = async (repairId, quoteId) => {
    const result = await Swal.fire({
      title: 'ยืนยันการอนุมัติ',
      text: 'คุณต้องการอนุมัติใบเสนอราคานี้หรือไม่?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10B981',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'อนุมัติ',
      cancelButtonText: 'ยกเลิก'
    });

    if (result.isConfirmed) {
      try {
        const firestore = getFirestore(app);

        await updateDoc(doc(firestore, "repairRequests", repairId), {
          status: 'approved',
          updatedAt: new Date(),
        });

        await updateDoc(doc(firestore, "repairQuotes", quoteId), {
          status: 'approved',
          approvedAt: new Date(),
        });

        Swal.fire({
          icon: "success",
          title: "อนุมัติสำเร็จ",
          text: "ใบเสนอราคาได้รับการอนุมัติแล้ว ช่างจะเริ่มการซ่อมเร็วๆ นี้",
          timer: 3000,
          showConfirmButton: false
        });

      } catch (error) {
        console.error("Error approving quote:", error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถอนุมัติได้",
        });
      }
    }
  };

  const rejectQuote = async (repairId, quoteId) => {
    const result = await Swal.fire({
      title: 'ปฏิเสธใบเสนอราคา',
      html: `
        <div class="text-left">
          <p class="mb-4 text-gray-700">กรุณาระบุเหตุผลในการปฏิเสธ:</p>
          <div class="space-y-2">
            <label class="flex items-center">
              <input type="radio" name="rejectReason" value="ราคาแพงเกินไป" class="mr-2">
              ราคาแพงเกินไป
            </label>
            <label class="flex items-center">
              <input type="radio" name="rejectReason" value="ใช้เวลานานเกินไป" class="mr-2">
              ใช้เวลานานเกินไป
            </label>
            <label class="flex items-center">
              <input type="radio" name="rejectReason" value="ไม่ต้องการซ่อมแล้ว" class="mr-2">
              ไม่ต้องการซ่อมแล้ว
            </label>
            <label class="flex items-center">
              <input type="radio" name="rejectReason" value="อื่นๆ" class="mr-2">
              อื่นๆ
            </label>
          </div>
          <textarea 
            id="rejectNote" 
            placeholder="หมายเหตุเพิ่มเติม (ไม่บังคับ)" 
            class="w-full mt-3 p-2 border border-gray-300 rounded text-sm"
            rows="3"
          ></textarea>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'ยืนยันการปฏิเสธ',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => {
        const selectedReason = document.querySelector('input[name="rejectReason"]:checked');
        const note = document.getElementById('rejectNote').value;

        if (!selectedReason) {
          Swal.showValidationMessage('กรุณาเลือกเหตุผลในการปฏิเสธ');
          return false;
        }

        return {
          reason: selectedReason.value,
          note: note
        };
      }
    });

    if (result.isConfirmed) {
      try {
        const firestore = getFirestore(app);
        const { reason, note } = result.value;

        await updateDoc(doc(firestore, "repairRequests", repairId), {
          status: 'rejected',
          rejectionReason: reason,
          rejectionNote: note,
          updatedAt: new Date(),
        });

        await updateDoc(doc(firestore, "repairQuotes", quoteId), {
          status: 'rejected',
          rejectionReason: reason,
          rejectionNote: note,
          rejectedAt: new Date(),
        });

        await addDoc(collection(firestore, "repairMessages"), {
          requestId: repairId,
          userId: user.uid,
          message: `ปฏิเสธใบเสนอราคา\nเหตุผล: ${reason}${note ? `\nหมายเหตุ: ${note}` : ''}`,
          senderType: 'customer',
          senderName: user.displayName || user.email,
          createdAt: new Date(),
          isRead: false,
          messageType: 'rejection'
        });

        Swal.fire({
          icon: "success",
          title: "ปฏิเสธสำเร็จ",
          text: "ใบเสนอราคาได้รับการปฏิเสธแล้ว ช่างจะได้รับแจ้งและอาจส่งใบเสนอราคาใหม่",
          timer: 3000,
          showConfirmButton: false
        });

      } catch (error) {
        console.error("Error rejecting quote:", error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถปฏิเสธได้",
        });
      }
    }
  };

  const showRepairDetails = (repair) => {
    const quote = getQuoteForRepair(repair.id);
    const messages = getMessagesForRepair(repair.id);

    Swal.fire({
      title: `<div class="text-lg font-bold text-gray-800">รายละเอียดการซ่อม #${repair.queueNumber || repair.id.slice(0, 6).toUpperCase()}</div>`,
      html: `
        <div class="text-left space-y-4 max-h-[70vh] overflow-y-auto px-2">
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 class="font-bold text-blue-800 mb-2">ข้อมูลอุปกรณ์</h4>
            <div class="grid grid-cols-2 gap-3">
              <div><strong>ประเภท:</strong> ${repair.deviceType}</div>
              <div><strong>รุ่น:</strong> ${repair.model || 'ไม่ระบุ'}</div>
              <div><strong>วันที่แจ้ง:</strong> ${repair.createdAt ? repair.createdAt.toLocaleDateString("th-TH") : 'ไม่มีข้อมูล'}</div>
              <div><strong>อัปเดตล่าสุด:</strong> ${repair.updatedAt ? repair.updatedAt.toLocaleDateString("th-TH") : 'ไม่มีข้อมูล'}</div>
            </div>
          </div>

          <div class="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <h4 class="font-bold text-orange-800 mb-2">ปัญหาที่รายงาน</h4>
            <p class="text-gray-700 leading-relaxed">${repair.description || 'ไม่มีรายละเอียด'}</p>
          </div>

          ${quote ? `
          <div class="bg-${repair.status === 'rejected' ? 'red' : 'green'}-50 border border-${repair.status === 'rejected' ? 'red' : 'green'}-200 rounded-lg p-4">
            <h4 class="font-bold text-${repair.status === 'rejected' ? 'red' : 'green'}-800 mb-2">ใบเสนอราคา ${repair.status === 'rejected' ? '(ปฏิเสธแล้ว)' : ''}</h4>
            <div class="grid grid-cols-2 gap-4 mb-3">
              <div><strong>ราคา:</strong> ${quote.price.toLocaleString()} บาท</div>
              <div><strong>ระยะเวลา:</strong> ${quote.estimatedDays} วันทำการ</div>
            </div>
            <div><strong>รายละเอียด:</strong><br>${quote.repairDetails}</div>
            ${repair.status === 'rejected' && repair.rejectionReason ? `
              <div class="mt-3 p-3 bg-red-100 border border-red-200 rounded">
                <strong>เหตุผลการปฏิเสธ:</strong> ${repair.rejectionReason}<br>
                ${repair.rejectionNote ? `<strong>หมายเหตุ:</strong> ${repair.rejectionNote}` : ''}
              </div>
            ` : ''}
          </div>
          ` : ''}

          ${repair.technicianNote ? `
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 class="font-bold text-blue-800 mb-2">หมายเหตุจากช่าง</h4>
            <p class="text-gray-700">${repair.technicianNote}</p>
          </div>
          ` : ''}

          ${messages.length > 0 ? `
          <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h4 class="font-bold text-gray-800 mb-3">การสื่อสารล่าสุด</h4>
            <div class="space-y-2 max-h-40 overflow-y-auto">
              ${messages.slice(-5).map(msg => `
                <div class="p-2 border rounded ${msg.senderType === 'technician' ? 'bg-blue-50' : 'bg-green-50'}">
                  <div class="flex justify-between text-xs text-gray-600 mb-1">
                    <span><strong>${msg.senderName}</strong></span>
                    <span>${msg.createdAt ? msg.createdAt.toLocaleString("th-TH") : ''}</span>
                  </div>
                  <p class="text-sm">${msg.message}</p>
                </div>
              `).join('')}
            </div>
          </div>
          ` : ''}
        </div>
      `,
      confirmButtonText: 'ปิด',
      confirmButtonColor: '#3B82F6',
      width: '700px',
    });
  };

  if (loading || loadingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center bg-white rounded-2xl p-12 shadow-lg">
          <div className="w-20 h-20 bg-blue-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <i className="fas fa-user-slash text-white text-2xl"></i>
          </div>
          <h3 className="text-2xl font-bold text-gray-800 mb-2">ต้องเข้าสู่ระบบ</h3>
          <p className="text-gray-600">กรุณาเข้าสู่ระบบเพื่อใช้งานระบบติดตามการซ่อม</p>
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
          <div className="p-6 flex-1 flex flex-col overflow-auto">
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <div className="flex justify-between items-center mb-4">
                <h1 className="text-3xl font-bold text-gray-800">ระบบติดตามการซ่อม</h1>
                <div className="bg-blue-100 text-blue-800 py-2 px-4 rounded-full text-sm font-medium">
                  ลูกค้า
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
                <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">{repairs.length}</div>
                  <div className="text-sm opacity-90">ทั้งหมด</div>
                </div>
                <div className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">{repairs.filter(r => r.status === "pending" || r.status === "quoted").length}</div>
                  <div className="text-sm opacity-90">รอดำเนินการ</div>
                </div>
                <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">{repairs.filter(r => r.status === "in_progress").length}</div>
                  <div className="text-sm opacity-90">กำลังซ่อม</div>
                </div>
                <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">{repairs.filter(r => r.status === "completed").length}</div>
                  <div className="text-sm opacity-90">เสร็จสิ้น</div>
                </div>
                <div className="bg-gradient-to-r from-red-500 to-pink-600 text-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">{repairs.filter(r => r.status === "rejected").length}</div>
                  <div className="text-sm opacity-90">ปฏิเสธ</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center space-x-4">
                  <label className="font-medium text-gray-700">กรองตามสถานะ:</label>
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="border-2 border-gray-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-gray-600">
                  แสดง {filteredRepairs.length} รายการ
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              {filteredRepairs.length === 0 ? (
                <div className="p-16 text-center">
                  <div className="w-20 h-20 bg-gray-300 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="fas fa-search text-white text-2xl"></i>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">ไม่พบรายการ</h3>
                  <p className="text-gray-600">ไม่มีรายการที่ตรงกับเงื่อนไขที่เลือก</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="text-left py-4 px-6 font-semibold text-gray-700">คำขอ</th>
                        <th className="text-left py-4 px-6 font-semibold text-gray-700">อุปกรณ์</th>
                        <th className="text-left py-4 px-6 font-semibold text-gray-700">วันที่</th>
                        <th className="text-left py-4 px-6 font-semibold text-gray-700">สถานะ</th>
                        <th className="text-left py-4 px-6 font-semibold text-gray-700">ราคา</th>
                        <th className="text-left py-4 px-6 font-semibold text-gray-700">ข้อความ</th>
                        <th className="text-center py-4 px-6 font-semibold text-gray-700">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredRepairs.map((repair) => {
                        const quote = getQuoteForRepair(repair.id);
                        const messages = getMessagesForRepair(repair.id);
                        const hasNewMsg = hasNewMessages(repair.id);

                        return (
                          <tr key={repair.id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-4 px-6">
                              <div className="flex items-center">
                                <div className={`w-3 h-3 rounded-full mr-3 ${repair.status === 'pending' ? 'bg-yellow-400' :
                                    repair.status === 'quoted' ? 'bg-purple-400' :
                                      repair.status === 'approved' ? 'bg-blue-400' :
                                        repair.status === 'rejected' ? 'bg-red-400' :
                                          repair.status === 'in_progress' ? 'bg-green-400' :
                                            repair.status === 'completed' ? 'bg-emerald-400' : 'bg-gray-400'
                                  }`}></div>
                                <div>
                                  <div className="font-bold text-gray-900">
                                    #{repair.queueNumber || repair.id.slice(0, 6).toUpperCase()}
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    {repair.createdAt?.toLocaleDateString("th-TH")}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <div>
                                <div className="font-medium text-gray-900">{repair.deviceType}</div>
                                <div className="text-sm text-gray-600">{repair.model || 'ไม่ระบุรุ่น'}</div>
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <div className="text-sm text-gray-900">
                                {repair.updatedAt ? repair.updatedAt.toLocaleDateString("th-TH") : repair.createdAt?.toLocaleDateString("th-TH")}
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${statusColors[repair.status]}`}>
                                {statusLabels[repair.status]}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              {quote ? (
                                <div className={`font-bold ${repair.status === 'rejected' ? 'text-gray-500 line-through' : 'text-green-600'}`}>
                                  {quote.price.toLocaleString()} บาท
                                </div>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center">
                                <span className="text-sm text-gray-600 mr-2">{messages.length}</span>
                                {hasNewMsg && (
                                  <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                <button
                                  onClick={() => showRepairDetails(repair)}
                                  className="inline-flex items-center px-3 py-1 text-xs bg-blue-100 text-blue-700 hover:bg-blue-200 rounded border border-blue-300 transition-colors"
                                  title="ดูรายละเอียด"
                                >
                                  <i className="fas fa-eye mr-1"></i>
                                  ดู
                                </button>

                                <button
                                  onClick={() => {
                                    setSelectedRepair(repair);
                                    setShowChatModal(true);
                                  }}
                                  className="inline-flex items-center px-3 py-1 text-xs bg-green-100 text-green-700 hover:bg-green-200 rounded border border-green-300 transition-colors relative"
                                  title="สนทนา"
                                >
                                  <i className="fas fa-comments mr-1"></i>
                                  แชท
                                  {hasNewMsg && (
                                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full"></span>
                                  )}
                                </button>

                                {quote && repair.status === 'quoted' && (
                                  <>
                                    <button
                                      onClick={() => approveQuote(repair.id, quote.id)}
                                      className="inline-flex items-center px-3 py-1 text-xs bg-emerald-100 text-emerald-700 hover:bg-emerald-200 rounded border border-emerald-300 transition-colors"
                                      title="อนุมัติใบเสนอราคา"
                                    >
                                      <i className="fas fa-check mr-1"></i>
                                      อนุมัติ
                                    </button>
                                    <button
                                      onClick={() => rejectQuote(repair.id, quote.id)}
                                      className="inline-flex items-center px-3 py-1 text-xs bg-red-100 text-red-700 hover:bg-red-200 rounded border border-red-300 transition-colors"
                                      title="ปฏิเสธใบเสนอราคา"
                                    >
                                      <i className="fas fa-times mr-1"></i>
                                      ปฏิเสธ
                                    </button>
                                  </>
                                )}

                                {repair.status === 'rejected' && (
                                  <button
                                    onClick={() => {
                                      Swal.fire({
                                        title: 'ต้องการส่งคำขอใหม่หรือไม่?',
                                        text: 'ระบบจะสร้างคำขอซ่อมใหม่ด้วยข้อมูลเดิม',
                                        icon: 'question',
                                        showCancelButton: true,
                                        confirmButtonText: 'ส่งคำขอใหม่',
                                        cancelButtonText: 'ยกเลิก'
                                      }).then((result) => {
                                        if (result.isConfirmed) {
                                          Swal.fire({
                                            icon: 'success',
                                            title: 'สร้างคำขอใหม่สำเร็จ',
                                            text: 'คำขอซ่อมใหม่ถูกส่งไปยังระบบแล้ว'
                                          });
                                        }
                                      });
                                    }}
                                    className="inline-flex items-center px-3 py-1 text-xs bg-purple-100 text-purple-700 hover:bg-purple-200 rounded border border-purple-300 transition-colors"
                                    title="ส่งคำขอใหม่"
                                  >
                                    <i className="fas fa-redo mr-1"></i>
                                    ส่งใหม่
                                  </button>
                                )}

                                {(repair.status === 'pending' || repair.status === 'quoted') && (
                                  <button
                                    onClick={() => {
                                      Swal.fire({
                                        title: 'ยกเลิกคำขอซ่อม?',
                                        text: 'คุณแน่ใจหรือไม่ที่จะยกเลิกคำขอนี้ การดำเนินการนี้ไม่สามารถย้อนกลับได้',
                                        icon: 'warning',
                                        showCancelButton: true,
                                        confirmButtonColor: '#ef4444',
                                        confirmButtonText: 'ยกเลิกคำขอ',
                                        cancelButtonText: 'ไม่ยกเลิก'
                                      }).then(async (result) => {
                                        if (result.isConfirmed) {
                                          try {
                                            const firestore = getFirestore(app);
                                            await updateDoc(doc(firestore, "repairRequests", repair.id), {
                                              status: 'cancelled',
                                              cancelledAt: new Date(),
                                              updatedAt: new Date(),
                                            });

                                            Swal.fire({
                                              icon: 'success',
                                              title: 'ยกเลิกแล้ว',
                                              text: 'คำขอซ่อมถูกยกเลิกเรียบร้อยแล้ว'
                                            });
                                          } catch (error) {
                                            Swal.fire({
                                              icon: 'error',
                                              title: 'เกิดข้อผิดพลาด',
                                              text: 'ไม่สามารถยกเลิกคำขอได้'
                                            });
                                          }
                                        }
                                      });
                                    }}
                                    className="inline-flex items-center px-3 py-1 text-xs bg-gray-100 text-gray-700 hover:bg-gray-200 rounded border border-gray-300 transition-colors"
                                    title="ยกเลิกคำขอ"
                                  >
                                    <i className="fas fa-ban mr-1"></i>
                                    ยกเลิก
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ChatModal
        isOpen={showChatModal}
        onClose={() => {
          setShowChatModal(false);
          setSelectedRepair(null);
        }}
        repair={selectedRepair}
        currentUser={user}
        messages={selectedRepair ? getMessagesForRepair(selectedRepair.id) : []}
        onSendMessage={sendMessage}
        isSending={sendingMessage}
        userType="customer"
      />
    </div>
  );
}