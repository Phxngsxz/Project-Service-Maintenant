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
import Swal from "sweetalert2";
import { useAuthState } from "react-firebase-hooks/auth";

export default function UserRepairRequests() {
  const [user, loadingAuth] = useAuthState(auth);
  const [repairRequests, setRepairRequests] = useState([]);
  const [repairQuotes, setRepairQuotes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const requestsPerPage = 10;
  const db = getFirestore(app);

  // ดึงข้อมูลคำขอซ่อมของ User ปัจจุบันแบบ Real-time
  useEffect(() => {
    if (!user || loadingAuth) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    // ดึงข้อมูลคำขอซ่อมที่เสร็จสิ้นแล้ว
    const repairQuery = query(
      collection(db, "repairRequests"),
      where("userId", "==", user.uid),
      where("status", "==", "completed")
    );

    const unsubscribeRepairs = onSnapshot(repairQuery, (querySnapshot) => {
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

      // จัดเรียงข้อมูลตามวันที่เสร็จสิ้น (ล่าสุดไปเก่าสุด)
      const sortedRequests = requests.sort((a, b) => {
        if (!a.completedAt) return 1;
        if (!b.completedAt) return -1;
        return b.completedAt - a.completedAt;
      });

      setRepairRequests(sortedRequests);
      setIsLoading(false);
    });

    // ดึงข้อมูลใบเสนอราคา
    const unsubscribeQuotes = onSnapshot(
      collection(db, "repairQuotes"),
      (querySnapshot) => {
        const quotes = [];
        querySnapshot.forEach((doc) => {
          quotes.push({
            id: doc.id,
            ...doc.data(),
          });
        });
        setRepairQuotes(quotes);
      }
    );

    return () => {
      unsubscribeRepairs();
      unsubscribeQuotes();
    };
  }, [user, loadingAuth, db]);

  // ฟังก์ชันค้นหาและกรอง
  const filteredRequests = repairRequests.filter((request) => {
    const matchesSearch =
      request.deviceType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.serialNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.queueNumber?.toLowerCase().includes(searchTerm.toLowerCase());

    const now = new Date();
    const requestDate = request.completedAt || request.createdAt;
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

    return matchesSearch && matchesDate;
  });

  // คำนวณข้อมูลสำหรับหน้าปัจจุบัน
  const indexOfLastRequest = currentPage * requestsPerPage;
  const indexOfFirstRequest = indexOfLastRequest - requestsPerPage;
  const currentRequests = filteredRequests.slice(
    indexOfFirstRequest,
    indexOfLastRequest
  );
  const totalPages = Math.ceil(filteredRequests.length / requestsPerPage);

  // เปลี่ยนหน้า
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // ฟังก์ชันดึงใบเสนอราคา
  const getQuoteForRepair = (repairId) => {
    return repairQuotes.find(quote => quote.requestId === repairId);
  };

  // ฟังก์ชันแสดงรายละเอียด
  const showRepairDetails = (repair) => {
    setSelectedRepair(repair);
    setShowDetailsModal(true);
  };

  // ฟังก์ชันพิมพ์รายงาน
  const printReport = (repair = null) => {
    const repairsToPrint = repair ? [repair] : filteredRequests;
    
    if (repairsToPrint.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'ไม่มีข้อมูล',
        text: 'ไม่มีประวัติการซ่อมให้พิมพ์'
      });
      return;
    }

    const printWindow = window.open('', '_blank');
    const currentDate = new Date().toLocaleDateString('th-TH');
    
    let htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>ประวัติการซ่อม</title>
        <meta charset="utf-8">
        <style>
          body { 
            font-family: 'Sarabun', Arial, sans-serif; 
            margin: 20px; 
            line-height: 1.6;
          }
          .header { 
            text-align: center; 
            margin-bottom: 30px; 
            border-bottom: 2px solid #333;
            padding-bottom: 20px;
          }
          .header h1 { 
            color: #333; 
            margin: 0; 
            font-size: 24px;
          }
          .info { 
            margin-bottom: 20px; 
            background: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
          }
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin-bottom: 30px;
          }
          th, td { 
            border: 1px solid #ddd; 
            padding: 12px; 
            text-align: left;
            font-size: 14px;
          }
          th { 
            background-color: #f8f9fa; 
            font-weight: bold;
          }
          .total-row { 
            background-color: #e9ecef; 
            font-weight: bold;
          }
          .footer { 
            text-align: center; 
            margin-top: 30px; 
            font-size: 12px; 
            color: #666;
          }
          @media print {
            body { margin: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>ประวัติการซ่อมบำรุง</h1>
          <p>ลูกค้า: ${user?.displayName || user?.email || 'ไม่ระบุ'}</p>
          <p>วันที่พิมพ์: ${currentDate}</p>
        </div>
        
        <div class="info">
          <strong>สรุปข้อมูล:</strong><br>
          จำนวนรายการทั้งหมด: ${repairsToPrint.length} รายการ<br>
          ค่าใช้จ่ายรวม: ${repairsToPrint.reduce((total, repair) => {
            const quote = getQuoteForRepair(repair.id);
            return total + (quote?.price || 0);
          }, 0).toLocaleString()} บาท
        </div>

        <table>
          <thead>
            <tr>
              <th>ลำดับ</th>
              <th>วันที่เสร็จสิ้น</th>
              <th>หมายเลขคำขอ</th>
              <th>ประเภทอุปกรณ์</th>
              <th>รุ่น</th>
              <th>Serial Number</th>
              <th>ค่าซ่อม (บาท)</th>
              <th>หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>
    `;

    repairsToPrint.forEach((repair, index) => {
      const quote = getQuoteForRepair(repair.id);
      htmlContent += `
        <tr>
          <td>${index + 1}</td>
          <td>${repair.completedAt ? repair.completedAt.toLocaleDateString('th-TH') : '-'}</td>
          <td>#${repair.queueNumber || repair.id.slice(0,8).toUpperCase()}</td>
          <td>${repair.deviceType || '-'}</td>
          <td>${repair.model || '-'}</td>
          <td>${repair.serialNumber || '-'}</td>
          <td style="text-align: right">${quote ? quote.price.toLocaleString() : '-'}</td>
          <td>${repair.technicianNote || '-'}</td>
        </tr>
      `;
    });

    const totalAmount = repairsToPrint.reduce((total, repair) => {
      const quote = getQuoteForRepair(repair.id);
      return total + (quote?.price || 0);
    }, 0);

    htmlContent += `
          <tr class="total-row">
            <td colspan="6" style="text-align: right"><strong>รวมทั้งสิ้น:</strong></td>
            <td style="text-align: right"><strong>${totalAmount.toLocaleString()}</strong></td>
            <td></td>
          </tr>
        </tbody>
      </table>
      
      <div class="footer">
        <p>รายงานนี้ถูกสร้างโดยระบบจัดการซ่อมบำรุง - ${currentDate}</p>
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

  if (isLoading || loadingAuth) {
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
          <p className="text-gray-600">กรุณาเข้าสู่ระบบเพื่อดูประวัติการซ่อม</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-6 flex-1 flex flex-col overflow-auto">
            {/* Header */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-bold text-gray-800 mb-2">ประวัติการซ่อม</h1>
                  <p className="text-gray-600">รายการการซ่อมที่เสร็จสิ้นแล้วทั้งหมด</p>
                </div>
                <div className="flex items-center space-x-3 mt-4 md:mt-0">
                  <div className="bg-emerald-100 text-emerald-800 py-2 px-4 rounded-full text-sm font-medium">
                    {filteredRequests.length} รายการ
                  </div>
                  <button
                    onClick={() => printReport()}
                    className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg flex items-center transition-colors"
                    disabled={filteredRequests.length === 0}
                  >
                    <i className="fas fa-print mr-2"></i>
                    พิมพ์ทั้งหมด
                  </button>
                </div>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">{repairRequests.length}</div>
                      <div className="text-sm opacity-90">ซ่อมเสร็จแล้ว</div>
                    </div>
                    <i className="fas fa-check-circle text-3xl opacity-80"></i>
                  </div>
                </div>
                
                <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.reduce((total, repair) => {
                          const quote = getQuoteForRepair(repair.id);
                          return total + (quote?.price || 0);
                        }, 0).toLocaleString()}
                      </div>
                      <div className="text-sm opacity-90">บาท (รวม)</div>
                    </div>
                    <i className="fas fa-dollar-sign text-3xl opacity-80"></i>
                  </div>
                </div>
                
                <div className="bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.length > 0 
                          ? Math.round(repairRequests.reduce((total, repair) => {
                              const quote = getQuoteForRepair(repair.id);
                              return total + (quote?.price || 0);
                            }, 0) / repairRequests.length).toLocaleString()
                          : 0
                        }
                      </div>
                      <div className="text-sm opacity-90">บาท (เฉลี่ย)</div>
                    </div>
                    <i className="fas fa-calculator text-3xl opacity-80"></i>
                  </div>
                </div>
                
                <div className="bg-gradient-to-r from-orange-500 to-red-600 text-white rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-2xl font-bold">
                        {repairRequests.filter(r => {
                          const completedDate = r.completedAt || new Date();
                          const now = new Date();
                          const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                          return completedDate >= monthAgo;
                        }).length}
                      </div>
                      <div className="text-sm opacity-90">เดือนนี้</div>
                    </div>
                    <i className="fas fa-calendar-month text-3xl opacity-80"></i>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                    <input
                      type="text"
                      placeholder="ค้นหาจากประเภท รุ่น หรือ Serial Number..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                
                <div className="md:w-48">
                  <select
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="all">ทุกช่วงเวลา</option>
                    <option value="week">7 วันล่าสุด</option>
                    <option value="month">30 วันล่าสุด</option>
                    <option value="year">1 ปีล่าสุด</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
              {currentRequests.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-16">
                  <div className="text-center">
                    <div className="w-24 h-24 bg-gray-300 rounded-full flex items-center justify-center mx-auto mb-6">
                      <i className="fas fa-history text-white text-3xl"></i>
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">ยังไม่มีประวัติการซ่อม</h3>
                    <p className="text-gray-600">เมื่อมีการซ่อมเสร็จสิ้น ประวัติจะแสดงที่นี่</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                        <tr>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">วันที่เสร็จสิ้น</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">หมายเลขคำขอ</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">ประเภทอุปกรณ์</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">รุ่น</th>
                          <th className="text-left py-4 px-6 font-semibold text-gray-700">Serial Number</th>
                          <th className="text-right py-4 px-6 font-semibold text-gray-700">ค่าซ่อม (บาท)</th>
                          <th className="text-center py-4 px-6 font-semibold text-gray-700">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {currentRequests.map((repair, index) => {
                          const quote = getQuoteForRepair(repair.id);
                          
                          return (
                            <tr key={repair.id} className="hover:bg-gray-50 transition-colors">
                              <td className="py-4 px-6">
                                <div className="text-sm font-medium text-gray-900">
                                  {repair.completedAt 
                                    ? repair.completedAt.toLocaleDateString('th-TH', {
                                        year: 'numeric',
                                        month: 'short', 
                                        day: 'numeric'
                                      })
                                    : '-'
                                  }
                                </div>
                                <div className="text-xs text-gray-500">
                                  {repair.completedAt 
                                    ? repair.completedAt.toLocaleTimeString('th-TH', {
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })
                                    : ''
                                  }
                                </div>
                              </td>
                              <td className="py-4 px-6">
                                <div className="flex items-center">
                                  <div className="w-3 h-3 bg-emerald-400 rounded-full mr-3"></div>
                                  <div>
                                    <div className="font-bold text-gray-900">
                                      #{repair.queueNumber || repair.id.slice(0,8).toUpperCase()}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      สร้าง: {repair.createdAt?.toLocaleDateString('th-TH')}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-6">
                                <div className="font-medium text-gray-900">{repair.deviceType}</div>
                              </td>
                              <td className="py-4 px-6">
                                <div className="text-gray-900">{repair.model || '-'}</div>
                              </td>
                              <td className="py-4 px-6">
                                <div className="font-mono text-sm text-gray-900 bg-gray-100 px-2 py-1 rounded">
                                  {repair.serialNumber || '-'}
                                </div>
                              </td>
                              <td className="py-4 px-6 text-right">
                                {quote ? (
                                  <div className="font-bold text-emerald-600">
                                    {quote.price.toLocaleString()}
                                  </div>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              <td className="py-4 px-6">
                                <div className="flex items-center justify-center space-x-2">
                                  <button
                                    onClick={() => showRepairDetails(repair)}
                                    className="bg-blue-100 text-blue-700 hover:bg-blue-200 px-3 py-1 rounded text-sm transition-colors"
                                    title="ดูรายละเอียด"
                                  >
                                    <i className="fas fa-eye mr-1"></i>
                                    ดู
                                  </button>
                                  
                                  <button
                                    onClick={() => printReport(repair)}
                                    className="bg-green-100 text-green-700 hover:bg-green-200 px-3 py-1 rounded text-sm transition-colors"
                                    title="พิมพ์รายการนี้"
                                  >
                                    <i className="fas fa-print mr-1"></i>
                                    พิมพ์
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
                                className={`px-3 py-1 text-sm border rounded ${
                                  currentPage === page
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
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-auto shadow-2xl">
            <div className="p-6 border-b bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-t-xl">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold">
                    รายละเอียดการซ่อม #{selectedRepair.queueNumber || selectedRepair.id.slice(0,8).toUpperCase()}
                  </h2>
                  <p className="text-sm opacity-90">สถานะ: เสร็จสิ้น</p>
                </div>
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    setSelectedRepair(null);
                  }}
                  className="text-emerald-100 hover:text-white p-2 rounded-lg hover:bg-emerald-600 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Device Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-bold text-blue-800 mb-3 flex items-center">
                  <i className="fas fa-laptop mr-2"></i>
                  ข้อมูลอุปกรณ์
                </h3>
                <div className="grid grid-cols-2 gap-4">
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
                    <span className="font-medium text-gray-700">สี/สถานะภายนอก:</span>
                    <div className="text-gray-900">{selectedRepair.condition || 'ไม่ระบุ'}</div>
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <h3 className="font-bold text-gray-800 mb-3 flex items-center">
                  <i className="fas fa-clock mr-2"></i>
                  ไทม์ไลน์การซ่อม
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-blue-500 rounded-full mr-3"></div>
                    <div>
                      <span className="font-medium">วันที่แจ้งซ่อม:</span>
                      <span className="ml-2">{selectedRepair.createdAt?.toLocaleString('th-TH')}</span>
                    </div>
                  </div>
                  {selectedRepair.updatedAt && (
                    <div className="flex items-center">
                      <div className="w-3 h-3 bg-yellow-500 rounded-full mr-3"></div>
                      <div>
                        <span className="font-medium">อัปเดตล่าสุด:</span>
                        <span className="ml-2">{selectedRepair.updatedAt.toLocaleString('th-TH')}</span>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-emerald-500 rounded-full mr-3"></div>
                    <div>
                      <span className="font-medium">วันที่เสร็จสิ้น:</span>
                      <span className="ml-2">
                        {selectedRepair.completedAt?.toLocaleString('th-TH') || 'ไม่ระบุ'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Problem Description */}
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <h3 className="font-bold text-orange-800 mb-3 flex items-center">
                  <i className="fas fa-exclamation-triangle mr-2"></i>
                  ปัญหาที่รายงาน
                </h3>
                <p className="text-gray-700 leading-relaxed bg-white p-3 rounded border">
                  {selectedRepair.description || 'ไม่มีรายละเอียด'}
                </p>
              </div>

              {/* Quote Information */}
              {(() => {
                const quote = getQuoteForRepair(selectedRepair.id);
                if (quote) {
                  return (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                      <h3 className="font-bold text-emerald-800 mb-3 flex items-center">
                        <i className="fas fa-file-invoice-dollar mr-2"></i>
                        ข้อมูลการชำระเงิน
                      </h3>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <span className="font-medium text-gray-700">ราคา:</span>
                          <div className="text-2xl font-bold text-emerald-600">
                            {quote.price.toLocaleString()} บาท
                          </div>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">ระยะเวลาซ่อม:</span>
                          <div className="text-gray-900">{quote.estimatedDays} วันทำการ</div>
                        </div>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">รายละเอียดการซ่อม:</span>
                        <div className="bg-white p-3 rounded border mt-1">
                          {quote.repairDetails || 'ไม่มีรายละเอียด'}
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Technician Notes */}
              {selectedRepair.technicianNote && (
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                  <h3 className="font-bold text-purple-800 mb-3 flex items-center">
                    <i className="fas fa-user-cog mr-2"></i>
                    หมายเหตุจากช่างเทคนิค
                  </h3>
                  <p className="text-gray-700 leading-relaxed bg-white p-3 rounded border">
                    {selectedRepair.technicianNote}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
                <button
                  onClick={() => printReport(selectedRepair)}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-3 px-6 rounded-lg flex items-center justify-center transition-colors"
                >
                  <i className="fas fa-print mr-2"></i>
                  พิมพ์รายการนี้
                </button>
                
                <button
                  onClick={() => {
                    const quote = getQuoteForRepair(selectedRepair.id);
                    const shareData = {
                      title: `ประวัติการซ่อม #${selectedRepair.queueNumber || selectedRepair.id.slice(0,8).toUpperCase()}`,
                      text: `${selectedRepair.deviceType} - ซ่อมเสร็จแล้ว${quote ? ` ค่าใช้จ่าย ${quote.price.toLocaleString()} บาท` : ''}`,
                      url: window.location.href
                    };
                    
                    if (navigator.share) {
                      navigator.share(shareData);
                    } else {
                      navigator.clipboard.writeText(
                        `${shareData.title}\n${shareData.text}\n${shareData.url}`
                      ).then(() => {
                        Swal.fire({
                          icon: 'success',
                          title: 'คัดลอกแล้ว!',
                          text: 'ข้อมูลถูกคัดลอกไปยังคลิปบอร์ด',
                          timer: 2000,
                          showConfirmButton: false
                        });
                      });
                    }
                  }}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3 px-6 rounded-lg flex items-center justify-center transition-colors"
                >
                  <i className="fas fa-share-alt mr-2"></i>
                  แชร์ข้อมูล
                </button>
                
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    setSelectedRepair(null);
                  }}
                  className="flex-1 bg-gray-500 hover:bg-gray-600 text-white py-3 px-6 rounded-lg flex items-center justify-center transition-colors"
                >
                  <i className="fas fa-times mr-2"></i>
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}