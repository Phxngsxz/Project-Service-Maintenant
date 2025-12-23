"use client";
import { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  updateDoc,
  addDoc,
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

export default function TechnicianRepairManagement() {
  const [repairs, setRepairs] = useState([]);
  const [repairQuotes, setRepairQuotes] = useState([]);
  const [repairMessages, setRepairMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [note, setNote] = useState("");
  const [showChatModal, setShowChatModal] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const repairsPerPage = 10;
  const db = getFirestore(app);

  useEffect(() => {
    if (selectedRepair) {
      setNote(selectedRepair.technicianNote || "");
    }
  }, [selectedRepair]);

  useEffect(() => {
    setLoading(true);

    const fetchUsersAndRepairs = async () => {
      try {
        const usersSnapshot = await getDocs(collection(db, "users"));
        const usersMap = {};
        usersSnapshot.forEach((userDoc) => {
          const userData = userDoc.data();
          usersMap[userDoc.id] = {
            displayName: userData.displayName || userData.name || "ไม่มีชื่อ",
            email: userData.email || ""
          };
        });

        const unsubscribeRepairs = onSnapshot(
          collection(db, "repairRequests"),
          (querySnapshot) => {
            const repairsData = [];
            querySnapshot.forEach((doc) => {
              const data = doc.data();
              repairsData.push({
                id: doc.id,
                ...data,
                userName: usersMap[data.userId]?.displayName || "ไม่พบข้อมูล",
                userEmail: usersMap[data.userId]?.email || "",
                createdAt: data.createdAt?.toDate(),
                updatedAt: data.updatedAt?.toDate(),
              });
            });
            setRepairs(repairsData.sort((a, b) => b.createdAt - a.createdAt));
          }
        );

        return unsubscribeRepairs;
      } catch (error) {
        console.error("Error fetching data:", error);
        setLoading(false);
      }
    };

    fetchUsersAndRepairs().then((unsubscribeRepairs) => {
      if (unsubscribeRepairs) {
        window.unsubscribeRepairs = unsubscribeRepairs;
      }
    });

    const unsubscribeQuotes = onSnapshot(
      collection(db, "repairQuotes"),
      (querySnapshot) => {
        const quotesData = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          quotesData.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
          });
        });
        setRepairQuotes(quotesData);
      }
    );

    const unsubscribeMessages = onSnapshot(
      collection(db, "repairMessages"),
      (querySnapshot) => {
        const messagesData = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          messagesData.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
          });
        });
        setRepairMessages(messagesData);
        setLoading(false);
      }
    );

    return () => {
      if (window.unsubscribeRepairs) window.unsubscribeRepairs();
      unsubscribeQuotes();
      unsubscribeMessages();
    };
  }, []);

  const getStatusText = (status) => {
    const statusMap = {
      'pending': 'รอดำเนินการ',
      'quoted': 'ส่งใบเสนอราคาแล้ว',
      'approved': 'อนุมัติแล้ว',
      'in_progress': 'กำลังซ่อม',
      'completed': 'เสร็จสิ้น',
      'cancelled': 'ยกเลิก'
    };
    return statusMap[status] || status;
  };

  const getStatusClass = (status) => {
    const statusClasses = {
      'pending': 'bg-orange-100 text-orange-800',
      'quoted': 'bg-purple-100 text-purple-800',
      'approved': 'bg-blue-100 text-blue-800',
      'in_progress': 'bg-yellow-100 text-yellow-800',
      'completed': 'bg-green-100 text-green-800',
      'cancelled': 'bg-red-100 text-red-800'
    };
    return statusClasses[status] || 'bg-gray-100 text-gray-800';
  };

  const getQuoteForRepair = (repairId) => {
    return repairQuotes.find(quote => quote.requestId === repairId);
  };

  const getMessagesForRepair = (repairId) => {
    return repairMessages
      .filter(msg => msg.requestId === repairId)
      .sort((a, b) => a.createdAt - b.createdAt);
  };

  const showManagementModal = (repair) => {
    setSelectedRepair(repair);
    const quote = getQuoteForRepair(repair.id);
    setSelectedQuote(quote);
    setNote(repair.technicianNote || "");

    Swal.fire({
      title: '<span class="text-blue-600 font-bold text-xl">ติดตามสถานะการซ่อม</span>',
      html: `
        <div class="text-left space-y-6">
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 class="font-semibold text-blue-800 mb-3">ข้อมูลคำขอ #${repair.queueNumber || repair.id.slice(0, 6).toUpperCase()}</h3>
            <div class="space-y-2">
              <p class="text-sm"><strong>ลูกค้า:</strong> ${repair.userName}</p>
              <p class="text-sm"><strong>อุปกรณ์:</strong> ${repair.deviceType} - ${repair.model}</p>
              <p class="text-sm"><strong>สถานะ:</strong> 
                <span class="px-2 py-1 rounded text-xs font-medium ${getStatusClass(repair.status).replace(' text-', ' bg-').replace('100', '100 text-').split('text-')[1]}">${getStatusText(repair.status)}</span>
              </p>
              ${quote ? `<p class="text-sm"><strong>ราคา:</strong> <span class="text-green-600 font-semibold">${quote.price.toLocaleString()} บาท</span></p>` : ''}
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">หมายเหตุช่าง</label>
              <textarea id="technicianNote" placeholder="เพิ่มหมายเหตุเกี่ยวกับการซ่อม..." 
                class="w-full border border-gray-300 rounded-lg p-3 text-sm h-20 focus:outline-none focus:ring-2 focus:ring-blue-500">${repair.technicianNote || ''}</textarea>
            </div>

            <div class="space-y-3">
              <h4 class="font-medium text-gray-800">จัดการสถานะ:</h4>
              
              ${repair.status === 'approved' ? `
              <button onclick="handleStatusUpdate('${repair.id}', 'in_progress')" 
                class="w-full py-2 px-4 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 font-medium transition-colors flex items-center justify-center">
                <i class="fas fa-play mr-2"></i> เริ่มการซ่อม
              </button>
              ` : ''}
              
              ${repair.status === 'in_progress' ? `
              <button onclick="handleStatusUpdate('${repair.id}', 'completed')" 
                class="w-full py-2 px-4 bg-green-500 text-white rounded-lg hover:bg-green-600 font-medium transition-colors flex items-center justify-center">
                <i class="fas fa-check mr-2"></i> เสร็จสิ้น
              </button>
              ` : ''}
              
              ${(repair.status === 'approved' || repair.status === 'in_progress') ? `
              <button onclick="handleStatusUpdate('${repair.id}', 'cancelled')" 
                class="w-full py-2 px-4 bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium transition-colors flex items-center justify-center">
                <i class="fas fa-times mr-2"></i> ยกเลิกการซ่อม
              </button>
              ` : ''}
            </div>

            <div class="border-t pt-4 space-y-3">
              <h4 class="font-medium text-gray-800">สื่อสารกับลูกค้า:</h4>
              <div class="grid grid-cols-1 gap-2">
                <button onclick="openChatModal('${repair.id}')" 
                  class="py-2 px-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium transition-colors flex items-center justify-center">
                  <i class="fas fa-comments mr-2"></i> แชทกับลูกค้า
                </button>
              </div>
            </div>
          </div>
        </div>
      `,
      confirmButtonText: 'ปิด',
      confirmButtonColor: '#6B7280',
      width: '600px',
      customClass: {
        popup: 'rounded-2xl border-0',
        confirmButton: 'rounded-lg text-sm font-medium'
      },
      didOpen: () => {
        window.handleStatusUpdate = async (repairId, status) => {
          const noteValue = document.getElementById('technicianNote')?.value || '';
          await updateRepairStatusFromModal(repairId, status, noteValue);
          Swal.close();
        };

        window.openChatModal = (repairId) => {
          Swal.close();
          const repair = repairs.find(r => r.id === repairId);
          if (repair) {
            setSelectedRepair(repair);
            setShowChatModal(true);
          }
        };
      },
      willClose: () => {
        delete window.handleStatusUpdate;
        delete window.openChatModal;
      }
    });
  };

  const updateRepairStatusFromModal = async (repairId, status, noteValue) => {
    try {
      const updateData = {
        status,
        updatedAt: new Date(),
      };

      if (noteValue && noteValue.trim()) {
        updateData.technicianNote = noteValue.trim();
      }

      await updateDoc(doc(db, "repairRequests", repairId), updateData);

      let statusText = '';
      switch (status) {
        case 'in_progress': statusText = 'เริ่มการซ่อม'; break;
        case 'completed': statusText = 'เสร็จสิ้น'; break;
        case 'cancelled': statusText = 'ยกเลิก'; break;
        default: statusText = 'อัปเดตสถานะ';
      }

      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: `${statusText}เรียบร้อยแล้ว`,
        timer: 2000,
        showConfirmButton: false
      });

    } catch (error) {
      console.error("Error updating repair:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ไม่สามารถอัปเดตสถานะได้",
      });
    }
  };

  const sendMessageToCustomer = async (messageText) => {
    if (!messageText.trim() || !selectedRepair || sendingMessage) return;

    setSendingMessage(true);
    try {
      await addDoc(collection(db, "repairMessages"), {
        requestId: selectedRepair.id,
        userId: selectedRepair.userId,
        message: messageText.trim(),
        senderType: 'technician',
        senderName: 'ช่างเทคนิค',
        createdAt: new Date(),
        isRead: false,
      });

    } catch (error) {
      console.error("Error sending message:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ไม่สามารถส่งข้อความได้",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const viewRepairDetails = (repair) => {
    const quote = getQuoteForRepair(repair.id);

    Swal.fire({
      title: '<span class="text-blue-600 font-bold text-xl">รายละเอียดคำขอซ่อม</span>',
      html: `
        <div class="text-left space-y-4">
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 class="font-semibold text-blue-800 mb-2">ข้อมูลลูกค้า</h3>
            <p class="text-gray-700"><strong>ชื่อ:</strong> ${repair.userName || 'ไม่มีข้อมูล'}</p>
            <p class="text-gray-700"><strong>อีเมล:</strong> ${repair.userEmail || 'ไม่มีข้อมูล'}</p>
            <p class="text-gray-700"><strong>วันที่:</strong> ${repair.createdAt ? repair.createdAt.toLocaleString("th-TH") : 'ไม่มีข้อมูล'}</p>
          </div>
          
          <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h3 class="font-semibold text-gray-800 mb-2">ข้อมูลอุปกรณ์</h3>
            <p class="text-gray-700"><strong>ประเภท:</strong> ${repair.deviceType || 'ไม่มีข้อมูล'}</p>
            <p class="text-gray-700"><strong>รุ่น:</strong> ${repair.model || 'ไม่มีข้อมูล'}</p>
            <p class="text-gray-700"><strong>Serial Number:</strong> ${repair.serialNumber || 'ไม่มีข้อมูล'}</p>
            <p class="text-gray-700"><strong>ความเร่งด่วน:</strong> 
              <span class="${repair.priority === 'high' ? 'text-red-600' : repair.priority === 'medium' ? 'text-yellow-600' : 'text-gray-600'}">
                ${repair.priority === 'high' ? 'เร่งด่วนมาก' : repair.priority === 'medium' ? 'เร่งด่วนปานกลาง' : 'ปกติ'}
              </span>
            </p>
          </div>
          
          <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h3 class="font-semibold text-yellow-800 mb-2">ปัญหาที่รายงาน</h3>
            <div class="bg-white border rounded p-3 text-sm">
              ${repair.description || 'ไม่มีรายละเอียด'}
            </div>
          </div>

          ${quote ? `
          <div class="bg-green-50 border border-green-200 rounded-lg p-4">
            <h3 class="font-semibold text-green-800 mb-2">ใบเสนอราคา</h3>
            <p class="text-gray-700"><strong>หมายเลขคิว:</strong> ${quote.queueNumber}</p>
            <p class="text-gray-700"><strong>ราคา:</strong> ${quote.price.toLocaleString()} บาท</p>
            <p class="text-gray-700"><strong>ระยะเวลา:</strong> ${quote.estimatedDays} วัน</p>
            <p class="text-gray-700"><strong>รายละเอียดการซ่อม:</strong></p>
            <div class="bg-white border rounded p-3 mt-1 text-sm">
              ${quote.repairDetails}
            </div>
          </div>
          ` : ''}

          ${repair.images && repair.images.length > 0 ? `
          <div class="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <h3 class="font-semibold text-purple-800 mb-2">รูปภาพที่แนบ (${repair.images.length} รูป)</h3>
            <div class="grid grid-cols-2 gap-3">
              ${repair.images.map((img, index) => `
                <div class="relative group cursor-pointer" onclick="showImageModal('${img.data}', '${img.name}', ${index})">
                  <img src="${img.data}" alt="${img.name}" class="w-full h-32 object-cover rounded border hover:shadow-lg transition-shadow">
                  <div class="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all rounded flex items-center justify-center">
                    <i class="fas fa-expand text-white opacity-0 group-hover:opacity-100 transition-opacity text-xl"></i>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          ` : ''}
        </div>
      `,
      confirmButtonText: 'ปิด',
      confirmButtonColor: '#3B82F6',
      customClass: {
        popup: 'rounded-2xl border-0 max-w-2xl',
        confirmButton: 'rounded-lg text-sm font-medium'
      },
      width: '700px',
      didOpen: () => {
        window.showImageModal = (imageSrc, imageName, index) => {
          Swal.fire({
            title: `<span class="text-purple-600 font-bold">${imageName}</span>`,
            html: `
              <div class="text-center">
                <img src="${imageSrc}" alt="${imageName}" class="max-w-full max-h-[70vh] object-contain rounded-lg shadow-lg mx-auto">
                <p class="text-sm text-gray-500 mt-3">รูปที่ ${index + 1} จาก ${repair.images.length} รูป</p>
              </div>
            `,
            showConfirmButton: false,
            showCloseButton: true,
            customClass: {
              popup: 'rounded-2xl border-0',
              closeButton: 'text-gray-400 hover:text-gray-600'
            },
            width: 'auto',
            backdrop: true,
            allowOutsideClick: true
          });
        };
      },
      willClose: () => {
        delete window.showImageModal;
      }
    });
  };

  const filteredRepairs = repairs.filter(repair => {
    if (statusFilter === "all") return true;
    return repair.status === statusFilter;
  });

  const indexOfLastRepair = currentPage * repairsPerPage;
  const indexOfFirstRepair = indexOfLastRepair - repairsPerPage;
  const currentRepairs = filteredRepairs.slice(indexOfFirstRepair, indexOfLastRepair);
  const totalPages = Math.ceil(filteredRepairs.length / repairsPerPage);

  const renderTableRows = () => {
    if (currentRepairs.length === 0) {
      return (
        <tr>
          <td colSpan="5" className="p-12 text-center text-gray-500">
            <div className="flex flex-col items-center">
              <i className="fas fa-wrench text-4xl text-gray-300 mb-4"></i>
              <p className="text-lg mb-2">ไม่พบคำขอซ่อม</p>
              <p className="text-sm">ไม่มีคำขอซ่อมสำหรับสถานะที่เลือก</p>
            </div>
          </td>
        </tr>
      );
    }

    return currentRepairs.map((repair) => {
      const messages = getMessagesForRepair(repair.id);
      const hasNewMessages = messages.some(msg =>
        msg.senderType === 'customer' &&
        new Date() - msg.createdAt < 24 * 60 * 60 * 1000
      );

      return (
        <tr key={repair.id} className="border-b hover:bg-gray-50">
          <td className="p-3">
            <div className="flex items-center">
              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">
                #{repair.queueNumber || repair.id.slice(0, 6).toUpperCase()}
              </span>
              {hasNewMessages && (
                <span className="ml-2 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
              )}
            </div>
          </td>
          <td className="p-3">
            <div className="text-sm">
              <div className="font-medium truncate max-w-[160px]" title={repair.userName || 'ไม่มีข้อมูล'}>
                {repair.userName || 'ไม่มีข้อมูล'}
              </div>
              <div className="text-gray-500 text-xs truncate max-w-[160px]" title={repair.userEmail || 'ไม่มีข้อมูล'}>
                {repair.userEmail || 'ไม่มีข้อมูล'}
              </div>
            </div>
          </td>
          <td className="p-3">
            <div className="text-sm">
              <div className="font-medium truncate max-w-[180px]" title={repair.deviceType}>
                {repair.deviceType}
              </div>
              <div className="text-gray-500 truncate max-w-[180px]" title={repair.model}>
                {repair.model}
              </div>
            </div>
          </td>
          <td className="p-3">
            <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getStatusClass(repair.status)}`}>
              {getStatusText(repair.status)}
            </span>
          </td>
          <td className="p-3">
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => showManagementModal(repair)}
                className="px-2 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600 transition-colors"
                title="จัดการ"
              >
                <i className="fas fa-cogs"></i> จัดการ
              </button>
              <button
                onClick={() => viewRepairDetails(repair)}
                className="px-2 py-1 bg-green-500 text-white rounded text-xs hover:bg-green-600 transition-colors"
                title="ดูรายละเอียด"
              >
                <i className="fas fa-eye"></i> ดูรายละเอียด
              </button>
              <button
                onClick={() => {
                  setSelectedRepair(repair);
                  setShowChatModal(true);
                }}
                className={`px-2 py-1 rounded text-xs transition-colors relative ${hasNewMessages
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-purple-500 text-white hover:bg-purple-600'
                  }`}
                title={hasNewMessages ? 'มีข้อความใหม่' : 'แชท'}
              >
                <i className="fas fa-comments"></i> แชท
                {hasNewMessages && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full text-[8px] flex items-center justify-center">
                    !
                  </span>
                )}
              </button>
            </div>
          </td>
        </tr>
      );
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-h-0">
        <Navbar />

        <div className="flex-1 flex flex-col overflow-hidden min-h-0">
          <div className="p-4 flex-1 flex flex-col min-h-0">
            <div className="bg-white rounded-2xl shadow-lg p-4 mb-4 flex-shrink-0">
              <div className="flex justify-between items-center mb-4">
                <h1 className="text-2xl font-bold text-gray-800">ติดตามสถานะการซ่อม</h1>
                <div className="flex items-center space-x-4">
                  <div className="bg-yellow-100 text-yellow-800 py-1 px-3 rounded-full text-sm font-medium">
                    Technician
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-yellow-500 to-orange-600 rounded-xl p-4 text-white">
                <p className="text-xl mb-1">ระบบติดตามสถานะการซ่อมสำหรับช่าง</p>
                <p className="opacity-80 text-sm">จัดการคำขอซ่อมที่อนุมัติแล้ว อัปเดตสถานะ และสื่อสารกับลูกค้า</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">คำขอทั้งหมด</h3>
                <p className="text-2xl font-bold">{repairs.length}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">อนุมัติแล้ว</h3>
                <p className="text-2xl font-bold text-blue-500">
                  {repairs.filter(r => r.status === "approved").length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">กำลังซ่อม</h3>
                <p className="text-2xl font-bold text-yellow-500">
                  {repairs.filter(r => r.status === "in_progress").length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">เสร็จสิ้น</h3>
                <p className="text-2xl font-bold text-green-500">
                  {repairs.filter(r => r.status === "completed").length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">ข้อความใหม่</h3>
                <p className="text-2xl font-bold text-purple-500">
                  {repairMessages.filter(msg =>
                    msg.senderType === 'customer' &&
                    new Date() - msg.createdAt < 24 * 60 * 60 * 1000
                  ).length}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg p-4 mb-4">
              <div className="flex items-center space-x-4">
                <label className="text-sm font-medium text-gray-700">กรองตามสถานะ:</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">ทั้งหมด</option>
                  <option value="approved">อนุมัติแล้ว</option>
                  <option value="in_progress">กำลังซ่อม</option>
                  <option value="completed">เสร็จสิ้น</option>
                  <option value="cancelled">ยกเลิก</option>
                </select>
                <span className="text-sm text-gray-500">
                  แสดง {filteredRepairs.length} รายการ
                </span>
              </div>
            </div>

            <div className="flex-1 min-h-0">
              <div className="bg-white rounded-2xl shadow-lg flex flex-col min-h-0 h-full">
                <div className="p-4 border-b flex-shrink-0">
                  <div className="flex justify-between items-center">
                    <h2 className="text-lg font-semibold">รายการคำขอซ่อม</h2>
                    <div className="text-sm text-gray-500">
                      หน้า {currentPage} จาก {totalPages > 0 ? totalPages : 1}
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-auto min-h-0">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse min-w-[800px]">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="p-3 text-left text-gray-600 border-b min-w-[120px]">เลขที่</th>
                          <th className="p-3 text-left text-gray-600 border-b min-w-[180px]">ลูกค้า</th>
                          <th className="p-3 text-left text-gray-600 border-b min-w-[200px]">อุปกรณ์</th>
                          <th className="p-3 text-left text-gray-600 border-b min-w-[120px]">สถานะ</th>
                          <th className="p-3 text-left text-gray-600 border-b min-w-[150px]">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {renderTableRows()}
                      </tbody>
                    </table>
                  </div>
                </div>

                {totalPages > 1 && (
                  <div className="p-4 border-t bg-gray-50 flex-shrink-0">
                    <div className="flex flex-col sm:flex-row justify-between items-center space-y-3 sm:space-y-0">
                      <div className="text-sm text-gray-600">
                        แสดง {indexOfFirstRepair + 1}-{Math.min(indexOfLastRepair, filteredRepairs.length)}
                        จาก {filteredRepairs.length} รายการ
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setCurrentPage(1)}
                          disabled={currentPage === 1}
                          className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          title="หน้าแรก"
                        >
                          <i className="fas fa-angle-double-left"></i>
                        </button>

                        <button
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <i className="fas fa-angle-left"></i>
                        </button>

                        <span className="text-sm text-gray-600">
                          หน้า {currentPage} จาก {totalPages > 0 ? totalPages : 1}
                        </span>

                        <button
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                          disabled={currentPage === totalPages || totalPages === 0}
                          className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <i className="fas fa-angle-right"></i>
                        </button>

                        <button
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={currentPage === totalPages || totalPages === 0}
                          className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          title="หน้าสุดท้าย"
                        >
                          <i className="fas fa-angle-double-right"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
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
        currentUser={{ uid: 'technician', role: 'technician' }}
        messages={selectedRepair ? getMessagesForRepair(selectedRepair.id) : []}
        onSendMessage={sendMessageToCustomer}
        isSending={sendingMessage}
        userType="technician"
      />
    </div>
  );
}