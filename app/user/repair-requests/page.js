"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth, app } from "../../firebaseConfig";
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { onAuthStateChanged } from "firebase/auth";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import Swal from "sweetalert2";
import { Plus, Edit2, Trash2, Smartphone, Laptop, Monitor, Tablet, Upload, X, Image as ImageIcon, Camera, Wrench } from "lucide-react";

export default function UserRepairRequests() {
  const router = useRouter();
  const db = getFirestore(app);
  const storage = getStorage(app);
  const [currentUser, setCurrentUser] = useState(null);
  const [repairRequests, setRepairRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    deviceType: "",
    brand: "",
    model: "",
    description: "",
    contactPhone: "",
  });
  const [editingRequest, setEditingRequest] = useState(null);
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
        fetchRepairRequests(user.uid);
      } else {
        router.push("/login");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const fetchRepairRequests = async (userId) => {
    try {
      const q = query(collection(db, "repairRequests"), where("userId", "==", userId));
      const querySnapshot = await getDocs(q);
      const requests = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setRepairRequests(requests);
    } catch (error) {
      console.error("Error fetching repair requests:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    setEditingRequest(null);
    setFormData({
      deviceType: "",
      brand: "",
      model: "",
      description: "",
      contactPhone: "",
    });
    setImageFiles([]);
    setImagePreviews([]);
    setShowModal(true);
  };

  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files);
    if (imageFiles.length + files.length > 5) {
      Swal.fire({
        icon: "warning",
        title: "รูปภาพเกินจำนวนที่กำหนด",
        text: "สามารถอัปโหลดได้สูงสุด 5 รูป",
      });
      return;
    }

    const newFiles = files.slice(0, 5 - imageFiles.length);
    setImageFiles([...imageFiles, ...newFiles]);

    newFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviews((prev) => [...prev, reader.result]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveImage = (index) => {
    setImageFiles(imageFiles.filter((_, i) => i !== index));
    setImagePreviews(imagePreviews.filter((_, i) => i !== (index + (editingRequest?.images?.length || 0))));
  };

  const uploadImages = async () => {
    const uploadPromises = imageFiles.map(async (file) => {
      const storageRef = ref(storage, `repair-images/${Date.now()}-${file.name}`);
      await uploadBytes(storageRef, file);
      return await getDownloadURL(storageRef);
    });
    return await Promise.all(uploadPromises);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsUploading(true);

    try {
      const imageUrls = await uploadImages();
      const requestData = {
        ...formData,
        images: editingRequest ? [...(editingRequest.images || []), ...imageUrls] : imageUrls,
        userId: currentUser.uid,
        userEmail: currentUser.email,
        status: "pending",
        createdAt: editingRequest ? editingRequest.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (editingRequest) {
        await updateDoc(doc(db, "repairRequests", editingRequest.id), requestData);
        Swal.fire({
          icon: "success",
          title: "แก้ไขสำเร็จ!",
          text: "ข้อมูลคำขอซ่อมได้ถูกอัปเดตแล้ว",
          timer: 2000,
        });
      } else {
        await addDoc(collection(db, "repairRequests"), requestData);
        Swal.fire({
          icon: "success",
          title: "สร้างคำขอสำเร็จ!",
          text: "คำขอซ่อมของคุณถูกส่งแล้ว",
          timer: 2000,
        });
      }

      setShowModal(false);
      fetchRepairRequests(currentUser.uid);
    } catch (error) {
      console.error("Error submitting repair request:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ไม่สามารถบันทึกข้อมูลได้",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleEdit = (request) => {
    setEditingRequest(request);
    setFormData({
      deviceType: request.deviceType,
      brand: request.brand,
      model: request.model,
      description: request.description,
      contactPhone: request.contactPhone,
    });
    setImagePreviews(request.images || []);
    setImageFiles([]);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "ยืนยันการลบ?",
      text: "คุณต้องการลบคำขอซ่อมนี้หรือไม่?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "repairRequests", id));
        Swal.fire("ลบสำเร็จ!", "คำขอซ่อมถูกลบแล้ว", "success");
        fetchRepairRequests(currentUser.uid);
      } catch (error) {
        console.error("Error deleting:", error);
        Swal.fire("เกิดข้อผิดพลาด!", "ไม่สามารถลบได้", "error");
      }
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: "bg-orange-100 text-orange-700",
      approved: "bg-blue-100 text-blue-700",
      in_progress: "bg-yellow-100 text-yellow-700",
      completed: "bg-green-100 text-green-700",
      cancelled: "bg-red-100 text-red-700",
    };
    return colors[status] || "bg-gray-100 text-gray-700";
  };

  const getStatusText = (status) => {
    const texts = {
      pending: "รอดำเนินการ",
      approved: "อนุมัติแล้ว",
      in_progress: "กำลังซ่อม",
      completed: "เสร็จสิ้น",
      cancelled: "ยกเลิก",
    };
    return texts[status] || status;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-screen bg-gray-50 overflow-hidden">
        <Sidebar />
        <div className="flex-1 flex flex-col">
          <Navbar />
          <main className="flex-1 overflow-auto p-4 md:p-8 space-y-6" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            <style jsx global>{`
            main::-webkit-scrollbar {
              display: none;
            }
          `}</style>

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-800">คำขอซ่อมของฉัน</h1>
                <p className="text-gray-500 mt-1">จัดการคำขอซ่อมอุปกรณ์ของคุณ</p>
              </div>
              <button
                onClick={handleCreateNew}
                className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-6 py-3 rounded-xl font-medium flex items-center gap-2 shadow-lg hover:shadow-xl transition-all"
              >
                <Plus className="w-5 h-5" />
                สร้างคำขอใหม่
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg p-6 text-white">
                <h3 className="text-blue-100 text-sm mb-2">ทั้งหมด</h3>
                <p className="text-3xl font-bold">{repairRequests.length}</p>
              </div>
              <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl shadow-lg p-6 text-white">
                <h3 className="text-orange-100 text-sm mb-2">รอดำเนินการ</h3>
                <p className="text-3xl font-bold">
                  {repairRequests.filter((r) => r.status === "pending").length}
                </p>
              </div>
              <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl shadow-lg p-6 text-white">
                <h3 className="text-yellow-100 text-sm mb-2">กำลังซ่อม</h3>
                <p className="text-3xl font-bold">
                  {repairRequests.filter((r) => r.status === "in_progress" || r.status === "approved").length}
                </p>
              </div>
              <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-white">
                <h3 className="text-green-100 text-sm mb-2">เสร็จสิ้น</h3>
                <p className="text-3xl font-bold">
                  {repairRequests.filter((r) => r.status === "completed").length}
                </p>
              </div>
            </div>

            {/* Requests List */}
            {repairRequests.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center">
                    <Monitor className="w-12 h-12 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-700">ยังไม่มีคำขอซ่อม</h3>
                    <p className="text-gray-500 mt-2">คลิกปุ่ม "สร้างคำขอใหม่" เพื่อเริ่มต้น</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {repairRequests.map((request) => (
                  <div key={request.id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-2xl">
                            {request.deviceType === "Smartphone" && "📱"}
                            {request.deviceType === "Laptop" && "💻"}
                            {request.deviceType === "Desktop" && "🖥️"}
                            {request.deviceType === "Tablet" && "📲"}
                          </span>
                          <h3 className="text-lg font-semibold text-gray-800">
                            {request.brand} {request.model}
                          </h3>
                        </div>
                        <p className="text-gray-600 mb-2">{request.description}</p>
                        <p className="text-sm text-gray-500">📞 {request.contactPhone}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(request.status)}`}>
                          {getStatusText(request.status)}
                        </span>
                        {request.status === "pending" && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleEdit(request)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(request.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {request.images && request.images.length > 0 && (
                      <div className="flex gap-2 mt-4">
                        {request.images.map((url, idx) => (
                          <img
                            key={idx}
                            src={url}
                            alt={`Image ${idx + 1}`}
                            className="w-20 h-20 object-cover rounded-lg border-2 border-gray-200"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Modal - Outside main divs */}
      {
        showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              {/* Hide scrollbar for this element */}
              <style jsx>{`
                div::-webkit-scrollbar {
                  display: none;
                }
              `}</style>
              <div className="sticky top-0 bg-blue-600 px-8 py-5 rounded-t-2xl shadow-sm z-10">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-white rounded-xl shadow-sm">
                      <Wrench className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-white tracking-tight">
                        {editingRequest ? "แก้ไขคำขอซ่อม" : "สร้างคำขอซ่อมใหม่"}
                      </h2>
                      <p className="text-blue-100 text-sm mt-0.5 font-medium">กรอกข้อมูลรายละเอียดอุปกรณ์ของคุณ</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-white/80 hover:text-white hover:bg-white/20 p-2.5 rounded-xl transition-all duration-200 ease-in-out"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="space-y-2.5">
                  <label className="block text-sm font-bold text-gray-700 ml-1">
                    ประเภทอุปกรณ์ <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={formData.deviceType}
                      onChange={(e) => setFormData({ ...formData, deviceType: e.target.value })}
                      className="w-full px-5 py-3.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 outline-none appearance-none font-medium text-gray-700 cursor-pointer hover:border-blue-400"
                      required
                    >
                      <option value="">เลือกประเภทอุปกรณ์</option>
                      <option value="Smartphone">📱 Smartphone (มือถือ)</option>
                      <option value="Laptop">💻 Laptop (โน้ตบุ๊ค)</option>
                      <option value="Desktop">🖥️ Desktop (คอมพิวเตอร์ตั้งโต๊ะ)</option>
                      <option value="Tablet">📲 Tablet (แท็บเล็ต)</option>
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-2.5">
                    <label className="block text-sm font-bold text-gray-700 ml-1">
                      ยี่ห้อ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      className="w-full px-5 py-3.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 outline-none font-medium placeholder:text-gray-400"
                      placeholder="เช่น Apple, Samsung, Dell"
                      required
                    />
                  </div>
                  <div className="space-y-2.5">
                    <label className="block text-sm font-bold text-gray-700 ml-1">
                      รุ่น <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.model}
                      onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                      className="w-full px-5 py-3.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 outline-none font-medium placeholder:text-gray-400"
                      placeholder="เช่น iPhone 15 Pro, MacBook Air"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="block text-sm font-bold text-gray-700 ml-1">
                    รายละเอียดปัญหา <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-5 py-3.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 outline-none font-medium placeholder:text-gray-400 h-32 resize-none"
                    placeholder="อธิบายอาการเสียที่พบอย่างละเอียด เพื่อการประเมินที่แม่นยำ..."
                    required
                  />
                </div>

                <div className="space-y-2.5">
                  <label className="block text-sm font-bold text-gray-700 ml-1">
                    เบอร์โทรติดต่อ <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      value={formData.contactPhone}
                      onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                      className="w-full px-5 py-3.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 outline-none font-medium placeholder:text-gray-400 pl-12"
                      placeholder="0xx-xxx-xxxx"
                      required
                    />
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                      <Smartphone className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="block text-sm font-bold text-gray-700 ml-1">
                    รูปภาพอุปกรณ์ (สูงสุด 5 รูป)
                  </label>
                  <div className="border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center hover:border-blue-400 hover:bg-blue-50/50 transition-all duration-300 group cursor-pointer relative overflow-hidden">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageSelect}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                      id="image-upload"
                      disabled={isUploading || imagePreviews.length >= 5}
                    />
                    <div className="flex flex-col items-center relative z-10">
                      <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                        <Camera className="w-8 h-8 text-blue-600" />
                      </div>
                      <p className="text-gray-900 font-bold mb-1">คลิกเพื่ออัปโหลดรูปภาพ</p>
                      <p className="text-sm text-gray-500">รองรับไฟล์ PNG, JPG (สูงสุด 5MB/รูป)</p>
                    </div>
                  </div>

                  {imagePreviews.length > 0 && (
                    <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 gap-4">
                      {imagePreviews.map((preview, index) => (
                        <div key={index} className="relative group aspect-square">
                          <img
                            src={preview}
                            alt={`Preview ${index + 1}`}
                            className="w-full h-full object-cover rounded-xl shadow-sm border border-gray-100"
                          />
                          {!isUploading && index >= (editingRequest?.images?.length || 0) && (
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(index - (editingRequest?.images?.length || 0))}
                              className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-all duration-200 transform hover:scale-110"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-4 pt-4 border-t border-gray-100 mt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 hover:border-gray-300 px-6 py-3.5 rounded-xl font-bold text-base transition-all duration-200 shadow-sm hover:shadow"
                    disabled={isUploading}
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3.5 rounded-xl font-bold text-base transition-all duration-200 shadow-md hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 flex items-center justify-center gap-2"
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        กำลังบันทึก...
                      </>
                    ) : (
                      <>{editingRequest ? "💾 บันทึกการแก้ไข" : "✨ สร้างคำขอ"}</>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }
    </>
  );
}
