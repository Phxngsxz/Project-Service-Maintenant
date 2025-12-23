"use client";

import { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  getFirestore,
} from "firebase/firestore";
import { app } from "../../firebaseConfig";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import Swal from "sweetalert2";

export default function AdminFeedback() {
  const [feedbacks, setFeedbacks] = useState([]);
  const [repairJobs, setRepairJobs] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // all, replied, pending
  const [currentPage, setCurrentPage] = useState(1);
  const feedbacksPerPage = 10;
  const db = getFirestore(app);

  // ✅ ดึง users + repairRequests
  useEffect(() => {
    const fetchRepairJobs = async () => {
      try {
        // ดึง users เก็บเป็น map
        const usersSnapshot = await getDocs(collection(db, "users"));
        const usersMap = {};
        usersSnapshot.forEach((userDoc) => {
          const userData = userDoc.data();
          usersMap[userDoc.id] = userData.displayName || "ไม่พบชื่อจริง";
        });

        // ดึง repairRequests
        const querySnapshot = await getDocs(collection(db, "repairRequests"));
        const jobs = {};
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          jobs[docSnap.id] = {
            description: data.description || "-",
            displayName: usersMap[data.userId] || data.userId || "-", // ✅ แสดงชื่อจริงแทน userId
            createdAt: data.createdAt?.toDate
              ? data.createdAt.toDate()
              : new Date(data.createdAt),
          };
        });

        setRepairJobs(jobs);
      } catch (error) {
        console.error("Error fetching repair jobs:", error);
      }
    };

    fetchRepairJobs();
  }, [db]);

  // ดึงข้อมูล feedbacks
  useEffect(() => {
    const fetchFeedbacks = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "feedbacks"));
        const data = [];
        querySnapshot.forEach((docSnap) => {
          const fbData = docSnap.data();
          data.push({
            id: docSnap.id,
            ...fbData,
            createdAt: fbData.createdAt?.toDate
              ? fbData.createdAt.toDate()
              : new Date(fbData.createdAt),
            replyAt: fbData.replyAt?.toDate
              ? fbData.replyAt.toDate()
              : fbData.replyAt
              ? new Date(fbData.replyAt)
              : null,
          });
        });
        data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setFeedbacks(data);
      } catch (error) {
        console.error("Error fetching feedbacks:", error);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "ไม่สามารถดึงข้อมูล feedback ได้",
          confirmButtonColor: "#0ea5e9",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchFeedbacks();
  }, [db]);

  // ฟังก์ชันตอบกลับ/แก้ไข feedback
  const handleReply = async (id, replyText) => {
    try {
      await updateDoc(doc(db, "feedbacks", id), {
        technicianReply: replyText,
        replyAt: new Date(),
      });

      setFeedbacks(
        feedbacks.map((f) =>
          f.id === id ? { ...f, technicianReply: replyText, replyAt: new Date() } : f
        )
      );

      Swal.fire({
        icon: "success",
        title: "สำเร็จ!",
        text: "บันทึกคำตอบแล้ว",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Error replying feedback:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ไม่สามารถบันทึกคำตอบได้",
      });
    }
  };

  // ฟังก์ชันลบ feedback
  const handleDelete = async (id) => {
    Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "คุณจะไม่สามารถกู้คืนข้อมูลนี้ได้!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ใช่, ลบเลย!",
      cancelButtonText: "ยกเลิก",
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await deleteDoc(doc(db, "feedbacks", id));
          const updatedFeedbacks = feedbacks.filter((f) => f.id !== id);
          setFeedbacks(updatedFeedbacks);

          // ตรวจสอบหน้าปัจจุบันหลังจากลบ
          const totalPagesAfterDelete = Math.ceil(
            filteredFeedbacks.filter((f) => f.id !== id).length / feedbacksPerPage
          );
          if (currentPage > totalPagesAfterDelete && currentPage > 1) {
            setCurrentPage(totalPagesAfterDelete);
          }

          Swal.fire("ลบสำเร็จ!", "Feedback ถูกลบเรียบร้อย", "success");
        } catch (error) {
          console.error("Error deleting feedback:", error);
          Swal.fire("ผิดพลาด!", "ไม่สามารถลบ feedback ได้", "error");
        }
      }
    });
  };

  // กรอง feedbacks
  const filteredFeedbacks = feedbacks.filter((fb) => {
    if (filter === "replied") return fb.technicianReply;
    if (filter === "pending") return !fb.technicianReply;
    return true;
  });

  // คำนวณข้อมูลสำหรับหน้าปัจจุบัน
  const indexOfLastFeedback = currentPage * feedbacksPerPage;
  const indexOfFirstFeedback = indexOfLastFeedback - feedbacksPerPage;
  const currentFeedbacks = filteredFeedbacks.slice(
    indexOfFirstFeedback,
    indexOfLastFeedback
  );
  const totalPages = Math.ceil(filteredFeedbacks.length / feedbacksPerPage);

  // เปลี่ยนหน้า
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // รีเซ็ตหน้าเมื่อเปลี่ยน filter
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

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
                <h1 className="text-2xl font-bold text-gray-800">
                  ระบบจัดการ Feedback ผู้ใช้
                </h1>
                <div className="flex items-center space-x-4">
                  <div className="bg-blue-100 text-blue-800 py-1 px-3 rounded-full text-sm font-medium">
                    Technician
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-green-500 to-blue-600 rounded-xl p-4 text-white">
                <p className="text-xl mb-1">จัดการความคิดเห็นและคำติชม</p>
                <p className="opacity-80 text-sm">
                  คุณสามารถดูและตอบกลับความคิดเห็นจากผู้ใช้ได้ที่นี่
                </p>
              </div>
            </div>

            {/* Stats section */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">Feedback ทั้งหมด</h3>
                <p className="text-2xl font-bold">{feedbacks.length}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">รอตอบกลับ</h3>
                <p className="text-2xl font-bold text-amber-500">
                  {feedbacks.filter((fb) => !fb.technicianReply).length}
                </p>
              </div>
              <div className="bg-white rounded-2xl shadow-lg p-4">
                <h3 className="text-gray-500 text-sm">ตอบกลับแล้ว</h3>
                <p className="text-2xl font-bold text-green-500">
                  {feedbacks.filter((fb) => fb.technicianReply).length}
                </p>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-4">
              <h3 className="text-gray-500 text-sm">คะแนนเฉลี่ย</h3>
              <p className="text-2xl font-bold text-yellow-500">
                {feedbacks.length > 0
                  ? (
                      feedbacks.reduce((sum, fb) => sum + fb.rating, 0) /
                      feedbacks.length
                    ).toFixed(1)
                  : "0.0"}
              </p>
            </div>

            {/* Filter section */}
            <div className="bg-white rounded-2xl shadow-lg p-4 mb-4">
              <h3 className="text-lg font-semibold mb-3">กรองข้อมูล</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => setFilter("all")}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    filter === "all"
                      ? "bg-blue-500 text-white shadow-md"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  ทั้งหมด ({feedbacks.length})
                </button>
                <button
                  onClick={() => setFilter("pending")}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    filter === "pending"
                      ? "bg-amber-500 text-white shadow-md"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  รอตอบกลับ (
                  {feedbacks.filter((fb) => !fb.technicianReply).length})
                </button>
                <button
                  onClick={() => setFilter("replied")}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    filter === "replied"
                      ? "bg-green-500 text-white shadow-md"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  ตอบกลับแล้ว (
                  {feedbacks.filter((fb) => fb.technicianReply).length})
                </button>
              </div>
            </div>

            {/* Feedback List section */}
            <div className="bg-white rounded-2xl shadow-lg flex-1 flex flex-col">
              <div className="p-4 border-b">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-semibold">รายการ Feedback</h2>
                  <div className="text-sm text-gray-500">
                    แสดง {indexOfFirstFeedback + 1}-
                    {Math.min(indexOfLastFeedback, filteredFeedbacks.length)} จาก{" "}
                    {filteredFeedbacks.length} รายการ
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-auto">
                {currentFeedbacks.length > 0 ? (
                  <div className="p-4 space-y-4">
                    {currentFeedbacks.map((fb, index) => {
                      const job = repairJobs[fb.requestId] || {};
                      return (
                        <div
                          key={fb.id}
                          className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow"
                        >
                          <div className="flex justify-between items-start mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-sm font-medium text-gray-500">
                                  #{indexOfFirstFeedback + index + 1}
                                </span>
                                <span
                                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    fb.technicianReply
                                      ? "bg-green-100 text-green-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {fb.technicianReply
                                    ? "ตอบกลับแล้ว"
                                    : "รอตอบกลับ"}
                                </span>
                              </div>
                              <p className="font-semibold text-gray-800 mb-2">
                                งาน: {job.description} (โดย {job.displayName})
                              </p>
                              {fb.rating && (
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-sm text-gray-600">
                                    คะแนน:
                                  </span>
                                  <div className="flex items-center">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <svg
                                        key={star}
                                        className={`w-4 h-4 ${
                                          star <= fb.rating
                                            ? "text-yellow-400"
                                            : "text-gray-300"
                                        }`}
                                        fill="currentColor"
                                        viewBox="0 0 20 20"
                                      >
                                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                      </svg>
                                    ))}
                                    <span className="ml-1 text-sm text-gray-600">
                                      ({fb.rating}/5)
                                    </span>
                                  </div>
                                </div>
                              )}
                              {fb.comment && (
                                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                                  <p className="text-sm text-gray-600 font-medium mb-1">
                                    แสดงความคิดเห็น:
                                  </p>
                                  <p className="text-sm text-gray-800">
                                    {fb.comment}
                                  </p>
                                </div>
                              )}
                              {fb.createdAt && (
                                <p className="text-xs text-gray-500">
                                  วันที่สร้าง:{" "}
                                  {fb.createdAt.toLocaleString("th-TH", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* คำตอบของช่าง */}
                          {fb.technicianReply && (
                            <div className="bg-green-50 rounded-lg p-3 mb-3 border-l-4 border-green-500">
                              <p className="text-sm font-medium text-green-800 mb-1">
                                คำตอบจากช่าง:
                              </p>
                              <p className="text-sm text-green-700">
                                {fb.technicianReply}
                              </p>
                              {fb.replyAt && (
                                <p className="text-xs text-green-600 mt-2">
                                  ตอบกลับเมื่อ:{" "}
                                  {fb.replyAt.toLocaleString("th-TH", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              )}
                            </div>
                          )}

                          {/* ปุ่มดำเนินการ */}
                          <div className="flex gap-2">
                            {fb.technicianReply ? (
                              <button
                                onClick={() =>
                                  Swal.fire({
                                    title: "แก้ไขคำตอบ",
                                    input: "textarea",
                                    inputValue: fb.technicianReply,
                                    showCancelButton: true,
                                    confirmButtonText: "บันทึก",
                                    cancelButtonText: "ยกเลิก",
                                  }).then((res) => {
                                    if (res.isConfirmed && res.value.trim()) {
                                      handleReply(fb.id, res.value);
                                    }
                                  })
                                }
                                className="px-3 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors"
                              >
                                แก้ไขคำตอบ
                              </button>
                            ) : (
                              <button
                                onClick={() =>
                                  Swal.fire({
                                    title: "ตอบกลับผู้ใช้",
                                    input: "textarea",
                                    inputPlaceholder: "พิมพ์คำตอบของคุณ...",
                                    showCancelButton: true,
                                    confirmButtonText: "ส่งคำตอบ",
                                    cancelButtonText: "ยกเลิก",
                                  }).then((res) => {
                                    if (res.isConfirmed && res.value.trim()) {
                                      handleReply(fb.id, res.value);
                                    }
                                  })
                                }
                                className="px-3 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors"
                              >
                                ตอบกลับ
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(fb.id)}
                              className="px-3 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
                            >
                              ลบ
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-gray-500">
                    ไม่มี Feedback ที่ตรงกับเงื่อนไข
                  </div>
                )}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="p-4 border-t flex justify-center">
                  <div className="flex gap-2">
                    {Array.from({ length: totalPages }, (_, i) => (
                      <button
                        key={i + 1}
                        onClick={() => paginate(i + 1)}
                        className={`px-3 py-1 rounded-lg text-sm font-medium ${
                          currentPage === i + 1
                            ? "bg-blue-500 text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
