"use client";

import { useState, useEffect } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
} from "firebase/firestore";
import { app, auth } from "../../firebaseConfig";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import Swal from "sweetalert2";

export default function UserRepairRequests() {
  const [repairRequests, setRepairRequests] = useState([]);
  const [completedRequests, setCompletedRequests] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState("feedbacks"); // feedbacks, requests
  const requestsPerPage = 10;
  const feedbacksPerPage = 6;
  const db = getFirestore(app);

  // ดึงข้อมูลคำขอซ่อมของผู้ใช้ + งานซ่อมเสร็จ + feedback
  useEffect(() => {
    setIsLoading(true);
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      const unsubscribeRequests = onSnapshot(
        collection(db, "repairRequests"),
        (snapshot) => {
          const allRequests = [];
          const completed = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.userId === user.uid) {
              const item = { id: docSnap.id, ...data, createdAt: data.createdAt?.toDate() };
              allRequests.push(item);
              if (data.status === "completed") completed.push({ ...item, updatedAt: data.updatedAt?.toDate() });
            }
          });
          // จัดเรียงข้อมูลล่าสุดไปเก่าสุด
          allRequests.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          completed.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

          setRepairRequests(allRequests);
          setCompletedRequests(completed);
        }
      );

      const unsubscribeFeedbacks = onSnapshot(collection(db, "feedbacks"), (snapshot) => {
        const fb = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.userId === user.uid) fb.push({ id: docSnap.id, ...data, createdAt: data.createdAt?.toDate() });
        });
        // จัดเรียงตามวันที่สร้าง
        fb.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setFeedbacks(fb);
        setIsLoading(false);
      });

      return () => {
        unsubscribeRequests();
        unsubscribeFeedbacks();
      };
    });

    return () => unsubscribeAuth();
  }, [db]);

  // Pagination for requests
  const indexOfLastRequest = currentPage * requestsPerPage;
  const indexOfFirstRequest = indexOfLastRequest - requestsPerPage;
  const currentRequests = repairRequests.slice(indexOfFirstRequest, indexOfLastRequest);
  const totalRequestPages = Math.ceil(repairRequests.length / requestsPerPage);

  // Pagination for feedbacks
  const indexOfLastFeedback = currentPage * feedbacksPerPage;
  const indexOfFirstFeedback = indexOfLastFeedback - feedbacksPerPage;
  const currentFeedbacks = feedbacks.slice(indexOfFirstFeedback, indexOfLastFeedback);
  const totalFeedbackPages = Math.ceil(feedbacks.length / feedbacksPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // รีเซ็ตหน้าเมื่อเปลี่ยน tab
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab]);

  // ฟังก์ชันเพิ่ม/แก้ไข feedback
  const handleFeedback = async (existingFeedback) => {
    const user = auth.currentUser;
    if (!user) return;

    const options = completedRequests
      .map(
        (req) =>
          `<option value="${req.id}" ${
            existingFeedback?.requestId === req.id ? "selected" : ""
          }>${req.description}</option>`
      )
      .join("");

    const result = await Swal.fire({
      title: `<span class="text-slate-800 font-bold text-2xl">${
        existingFeedback ? "✏️ แก้ไข" : "⭐ ประเมิน"
      } ความพึงพอใจ</span>`,
      html: `
        <div class="space-y-4 p-2">
          <div class="text-left">
            <label class="flex items-center text-slate-700 text-sm font-semibold mb-2">🔧 เลือกงานซ่อมที่เสร็จสิ้น</label>
            <select id="requestId" class="w-full px-4 py-3 border-2 border-sky-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-sky-100 bg-white shadow-sm">
              ${options}
            </select>
          </div>
          <div class="text-left">
            <label class="flex items-center text-slate-700 text-sm font-semibold mb-2">⭐ ความพึงพอใจ (ให้คะแนน)</label>
            <select id="rating" class="w-full px-4 py-3 border-2 border-sky-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-sky-100 bg-white shadow-sm">
              ${[1, 2, 3, 4, 5]
                .map(
                  (i) =>
                    `<option value="${i}" ${
                      existingFeedback?.rating === i ? "selected" : ""
                    }>${"⭐".repeat(i)}${"☆".repeat(5 - i)} - ${i} ดาว</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="text-left">
            <label class="flex items-center text-slate-700 text-sm font-semibold mb-2">💬 ความคิดเห็นเพิ่มเติม</label>
            <textarea id="comment" rows="4" class="w-full px-4 py-3 border-2 border-sky-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-sky-100 resize-none bg-white shadow-sm"
            placeholder="💭 โปรดแสดงความคิดเห็น...">${existingFeedback?.comment || ""}</textarea>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#0ea5e9",
      cancelButtonColor: "#64748b",
      focusConfirm: false,
      preConfirm: () => {
        const requestId = Swal.getPopup().querySelector("#requestId").value;
        const rating = Swal.getPopup().querySelector("#rating").value;
        const comment = Swal.getPopup().querySelector("#comment").value;
        if (!requestId || !rating) {
          Swal.showValidationMessage("❗ กรุณาเลือกงานและให้คะแนน");
          return false;
        }
        return { requestId, rating: Number(rating), comment };
      },
    });

    if (result.isConfirmed) {
      const { requestId, rating, comment } = result.value;
      try {
        if (existingFeedback) {
          await updateDoc(doc(db, "feedbacks", existingFeedback.id), {
            requestId,
            rating,
            comment,
            updatedAt: new Date(),
          });
        } else {
          await addDoc(collection(db, "feedbacks"), {
            requestId,
            userId: user.uid,
            rating,
            comment,
            createdAt: new Date(),
          });
        }
        Swal.fire({
          icon: "success",
          title: "บันทึกสำเร็จ",
          confirmButtonColor: "#0ea5e9",
        });
      } catch (error) {
        console.error(error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถบันทึก feedback ได้",
          confirmButtonColor: "#0ea5e9",
        });
      }
    }
  };

  // ฟังก์ชันลบ feedback
  const handleDeleteFeedback = async (id) => {
    const result = await Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "การประเมินนี้จะถูกลบถาวร!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบเลย",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "feedbacks", id));
        Swal.fire({
          icon: "success",
          title: "ลบสำเร็จ",
          confirmButtonColor: "#0ea5e9",
        });
      } catch (error) {
        console.error(error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถลบ feedback ได้",
          confirmButtonColor: "#0ea5e9",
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

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 flex-1 flex flex-col overflow-auto">
            {/* Header section */}
            <div className="bg-white rounded-2xl shadow-lg p-4 mb-4 flex-shrink-0">
              <div className="flex justify-between items-center mb-4">
                <h1 className="text-2xl font-bold text-gray-800">ระบบประเมินผลการบริการ</h1>
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => handleFeedback(null)}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-medium hover:bg-green-600 transition-colors"
                  >
                    ⭐ ประเมินผลการบริการ
                  </button>
                  <div className="bg-green-100 text-green-800 py-1 px-3 rounded-full text-sm font-medium">
                    User
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-green-500 to-teal-600 rounded-xl p-4 text-white">
                <p className="text-xl mb-1">ประเมินความพึงพอใจ</p>
                <p className="opacity-80 text-sm">คุณสามารถให้คะแนนและแสดงความคิดเห็นต่อการบริการได้ที่นี่</p>
              </div>
            </div>

            {/* Stats section */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">คำขอทั้งหมด</h3>
                <p className="text-2xl font-bold">{repairRequests.length}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">งานเสร็จสิ้น</h3>
                <p className="text-2xl font-bold text-green-500">
                  {completedRequests.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">ประเมินแล้ว</h3>
                <p className="text-2xl font-bold text-blue-500">
                  {feedbacks.length}
                </p>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="bg-white rounded-2xl shadow-lg p-4 mb-4">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab("feedbacks")}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeTab === "feedbacks" 
                      ? "bg-green-500 text-white shadow-md" 
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  📝 การประเมินของฉัน ({feedbacks.length})
                </button>
                <button
                  onClick={() => setActiveTab("requests")}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeTab === "requests" 
                      ? "bg-blue-500 text-white shadow-md" 
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  🔧 คำขอซ่อมของฉัน ({repairRequests.length})
                </button>
              </div>
            </div>

            {/* Content Section */}
            <div className="bg-white rounded-2xl shadow-lg flex-1 flex flex-col">
              <div className="p-4 border-b">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-semibold">
                    {activeTab === "feedbacks" ? "รายการการประเมิน" : "รายการคำขอซ่อม"}
                  </h2>
                  <div className="text-sm text-gray-500">
                    {activeTab === "feedbacks" ? (
                      <>แสดง {indexOfFirstFeedback + 1}-{Math.min(indexOfLastFeedback, feedbacks.length)} จาก {feedbacks.length} รายการ</>
                    ) : (
                      <>แสดง {indexOfFirstRequest + 1}-{Math.min(indexOfLastRequest, repairRequests.length)} จาก {repairRequests.length} รายการ</>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="flex-1 overflow-auto">
                {activeTab === "feedbacks" ? (
                  // Feedback Content
                  currentFeedbacks.length > 0 ? (
                    <div className="p-4 space-y-4">
                      {currentFeedbacks.map((fb) => {
                        const req = completedRequests.find((r) => r.id === fb.requestId);
                        return (
                          <div
                            key={fb.id}
                            className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow"
                          >
                            <div className="flex justify-between items-start mb-3">
                              <div className="flex-1">
                                <h3 className="font-semibold text-gray-800 text-lg mb-2">
                                  {req?.description || "ไม่มีข้อมูล"}
                                </h3>
                                <div className="flex items-center gap-3 mb-2">
                                  <div className="flex items-center">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <svg
                                        key={star}
                                        className={`w-5 h-5 ${
                                          star <= fb.rating ? 'text-yellow-400' : 'text-gray-300'
                                        }`}
                                        fill="currentColor"
                                        viewBox="0 0 20 20"
                                      >
                                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                      </svg>
                                    ))}
                                    <span className="ml-2 text-sm font-medium text-gray-600">
                                      {fb.rating}/5 ดาว
                                    </span>
                                  </div>
                                </div>
                                {fb.createdAt && (
                                  <p className="text-xs text-gray-500 mb-3">
                                    ประเมินเมื่อ: {fb.createdAt.toLocaleString("th-TH", {
                                      day: "2-digit",
                                      month: "2-digit",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </p>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleFeedback(fb)}
                                  className="px-3 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors"
                                >
                                  แก้ไข
                                </button>
                                <button
                                  onClick={() => handleDeleteFeedback(fb.id)}
                                  className="px-3 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
                                >
                                  ลบ
                                </button>
                              </div>
                            </div>

                            {fb.comment && (
                              <div className="bg-gray-50 rounded-lg p-3 mb-3">
                                <p className="text-sm text-gray-600 font-medium mb-1">ความคิดเห็น:</p>
                                <p className="text-sm text-gray-800">{fb.comment}</p>
                              </div>
                            )}

                            {fb.technicianReply && (
                              <div className="bg-blue-50 rounded-lg p-3 border-l-4 border-blue-500">
                                <p className="text-sm text-blue-700 font-medium mb-1">
                                  ตอบกลับจากช่าง:
                                </p>
                                <p className="text-sm text-blue-800">{fb.technicianReply}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-8">
                      <div className="text-center">
                        <div className="text-4xl mb-4">⭐</div>
                        <p className="text-gray-500 text-lg">ยังไม่มีการประเมิน</p>
                        <p className="text-gray-400 text-sm">เมื่อคุณมีงานซ่อมที่เสร็จสิ้นแล้ว คุณสามารถให้คะแนนและประเมินความพึงพอใจได้ที่นี่</p>
                      </div>
                    </div>
                  )
                ) : (
                  // Repair Requests Content
                  currentRequests.length > 0 ? (
                    <div className="overflow-auto">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-gray-50">
                            <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">ลำดับ</th>
                            <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">รายละเอียด</th>
                            <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">สถานะ</th>
                            <th className="p-3 text-left text-gray-600 border-b sticky top-0 bg-gray-50">วันที่สร้าง</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentRequests.map((request, index) => (
                            <tr key={request.id} className="border-b hover:bg-gray-50">
                              <td className="p-3">{indexOfFirstRequest + index + 1}</td>
                              <td className="p-3">{request.description}</td>
                              <td className="p-3">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                  request.status === 'completed' ? 'bg-green-100 text-green-800' :
                                  request.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-gray-100 text-gray-800'
                                }`}>
                                  {request.status === 'pending' ? 'รอดำเนินการ' :
                                   request.status === 'in_progress' ? 'กำลังดำเนินการ' :
                                   request.status === 'completed' ? 'เสร็จสิ้น' : 
                                   request.status === 'quoted' ? 'รอตอบรับราคา' : request.status}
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
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-8">
                      <div className="text-center">
                        <div className="text-4xl mb-4">🔧</div>
                        <p className="text-gray-500 text-lg">ยังไม่มีคำขอซ่อม</p>
                        <p className="text-gray-400 text-sm">เมื่อคุณสร้างคำขอซ่อมแล้ว จะแสดงรายการที่นี่</p>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Pagination */}
          {(activeTab === "feedbacks" ? totalFeedbackPages : totalRequestPages) > 1 && (
            <div className="p-4 border-t bg-white sticky bottom-0">
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-600">
                  หน้า {currentPage} จาก {activeTab === "feedbacks" ? totalFeedbackPages : totalRequestPages}
                </div>
                
                <nav className="inline-flex rounded-md shadow">
                  <button
                    onClick={() => paginate(currentPage > 1 ? currentPage - 1 : 1)}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-4 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    ก่อนหน้า
                  </button>
                  
                  <button
                    onClick={() => {
                      const totalPages = activeTab === "feedbacks" ? totalFeedbackPages : totalRequestPages;
                      paginate(currentPage < totalPages ? currentPage + 1 : totalPages);
                    }}
                    disabled={currentPage === (activeTab === "feedbacks" ? totalFeedbackPages : totalRequestPages) || (activeTab === "feedbacks" ? totalFeedbackPages : totalRequestPages) === 0}
                    className="relative inline-flex items-center px-4 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    ถัดไป
                  </button>
                </nav>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}