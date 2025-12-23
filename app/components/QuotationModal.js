"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function QuotationModal({
    isOpen,
    onClose,
    request,
    onSave,
    isSending
}) {
    const [formData, setFormData] = useState({
        queueNumber: "",
        repairDetails: "",
        price: "",
        estimatedDays: "",
        notes: ""
    });

    // Generate queue number on open
    useEffect(() => {
        if (isOpen && request) {
            const today = new Date();
            const dateStr = today.toLocaleDateString('th-TH', {
                year: '2-digit',
                month: '2-digit',
                day: '2-digit'
            }).replace(/\//g, '');
            const randomNum = Math.floor(Math.random() * 9000) + 1000;

            setFormData({
                queueNumber: `Q${dateStr}-${randomNum}`,
                repairDetails: request.description || "",
                price: "",
                estimatedDays: "1",
                notes: ""
            });
        }
    }, [isOpen, request]);

    const handleSubmit = (action) => {
        if (!formData.repairDetails || !formData.price || !formData.estimatedDays) {
            return; // Basic validation handled by parent or UI
        }
        onSave(formData, action);
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    />

                    <motion.div
                        initial={{ scale: 0.95, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0, y: 20 }}
                        className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                    >
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                                    <i className="fas fa-file-invoice-dollar text-xl"></i>
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold">สร้างใบเสนอราคา</h2>
                                    <p className="text-blue-100 text-xs">สำหรับคำขอ #{request?.queueNumber || request?.id?.slice(0, 6).toUpperCase()}</p>
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 hover:bg-white/20 rounded-full transition-colors"
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </div>

                        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                            {/* Left Column: Form */}
                            <div className="flex-1 p-6 overflow-y-auto border-r border-gray-100">
                                <div className="space-y-6">
                                    {/* Customer Info Summary */}
                                    <div className="bg-blue-50 rounded-xl p-4 border border-blue-100 flex items-start gap-3">
                                        <div className="mt-1 p-2 bg-blue-100 rounded-full text-blue-600">
                                            <i className="fas fa-user"></i>
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-bold text-blue-900">ข้อมูลลูกค้า</h3>
                                            <p className="text-sm text-blue-800">
                                                <span className="font-medium">ชื่อ:</span> {request?.userName}
                                            </p>
                                            <p className="text-sm text-blue-800">
                                                <span className="font-medium">อุปกรณ์:</span> {request?.deviceType} ({request?.model})
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-5">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                หมายเลขคิว <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                    <i className="fas fa-hashtag"></i>
                                                </span>
                                                <input
                                                    type="text"
                                                    value={formData.queueNumber}
                                                    onChange={(e) => setFormData({ ...formData, queueNumber: e.target.value })}
                                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-mono text-sm"
                                                    placeholder="Q-XXXX"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                รายละเอียดการซ่อม <span className="text-red-500">*</span>
                                            </label>
                                            <textarea
                                                value={formData.repairDetails}
                                                onChange={(e) => setFormData({ ...formData, repairDetails: e.target.value })}
                                                rows="4"
                                                className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-sm resize-none"
                                                placeholder="ระบุรายการซ่อม, อะไหล่ที่ต้องใช้, และรายละเอียดอื่นๆ..."
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-5">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                    ราคาประเมิน (บาท) <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                        ฿
                                                    </span>
                                                    <input
                                                        type="number"
                                                        value={formData.price}
                                                        onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                                        className="w-full pl-8 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-bold text-gray-800"
                                                        placeholder="0.00"
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                    ระยะเวลา (วัน) <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                        <i className="fas fa-clock"></i>
                                                    </span>
                                                    <input
                                                        type="number"
                                                        value={formData.estimatedDays}
                                                        onChange={(e) => setFormData({ ...formData, estimatedDays: e.target.value })}
                                                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                                                        placeholder="1"
                                                        min="1"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                                หมายเหตุเพิ่มเติม
                                            </label>
                                            <textarea
                                                value={formData.notes}
                                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                                rows="2"
                                                className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-sm resize-none"
                                                placeholder="เงื่อนไขการรับประกัน หรือข้อมูลอื่นๆ..."
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right Column: Live Preview */}
                            <div className="w-full lg:w-[400px] bg-gray-50 p-6 border-l border-gray-100 overflow-y-auto">
                                <div className="sticky top-0">
                                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                                        ตัวอย่างใบเสนอราคา (Live Preview)
                                    </h3>

                                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                                        {/* Preview Header */}
                                        <div className="bg-gray-800 text-white p-4 text-center">
                                            <div className="text-xs opacity-70 mb-1">ใบเสนอราคา</div>
                                            <div className="text-xl font-bold tracking-wider">
                                                {formData.queueNumber || "Q-XXXX"}
                                            </div>
                                        </div>

                                        {/* Preview Body */}
                                        <div className="p-5 space-y-4">
                                            <div className="flex justify-between items-start pb-4 border-b border-gray-100">
                                                <div>
                                                    <div className="text-xs text-gray-500">ลูกค้า</div>
                                                    <div className="font-medium text-sm text-gray-800">{request?.userName || "-"}</div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-xs text-gray-500">วันที่</div>
                                                    <div className="font-medium text-sm text-gray-800">
                                                        {new Date().toLocaleDateString('th-TH')}
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="text-xs text-gray-500 mb-1">รายการซ่อม</div>
                                                <div className="text-sm text-gray-800 bg-gray-50 p-3 rounded-lg min-h-[60px]">
                                                    {formData.repairDetails || <span className="text-gray-400 italic">ยังไม่มีรายละเอียด...</span>}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between bg-blue-50 p-4 rounded-xl">
                                                <div>
                                                    <div className="text-xs text-blue-600 mb-0.5">ราคาประเมิน</div>
                                                    <div className="text-xl font-bold text-blue-700">
                                                        {formData.price ? Number(formData.price).toLocaleString() : "0"} <span className="text-sm font-normal">บาท</span>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-xs text-blue-600 mb-0.5">ใช้เวลา</div>
                                                    <div className="font-bold text-blue-700">
                                                        {formData.estimatedDays || "0"} <span className="text-sm font-normal">วัน</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {formData.notes && (
                                                <div className="text-xs text-gray-500 bg-yellow-50 p-3 rounded-lg border border-yellow-100">
                                                    <span className="font-bold text-yellow-700">หมายเหตุ:</span> {formData.notes}
                                                </div>
                                            )}
                                        </div>

                                        {/* Preview Footer */}
                                        <div className="bg-gray-50 p-3 text-center border-t border-gray-100">
                                            <p className="text-[10px] text-gray-400">เอกสารนี้เป็นเพียงการประเมินราคาเบื้องต้น</p>
                                        </div>
                                    </div>

                                    {/* Email Preview Hint */}
                                    {request?.userEmail && (
                                        <div className="mt-4 flex items-center gap-2 text-xs text-green-600 bg-green-50 p-3 rounded-lg border border-green-100">
                                            <i className="fas fa-envelope"></i>
                                            <span>จะส่งไปยัง: <strong>{request.userEmail}</strong></span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="p-4 border-t border-gray-100 bg-white flex justify-end gap-3">
                            <button
                                onClick={onClose}
                                className="px-5 py-2.5 rounded-xl text-gray-600 hover:bg-gray-100 font-medium transition-colors text-sm"
                                disabled={isSending}
                            >
                                ยกเลิก
                            </button>

                            <button
                                onClick={() => handleSubmit('print')}
                                className="px-5 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium transition-colors text-sm flex items-center gap-2 shadow-sm"
                                disabled={isSending}
                            >
                                <i className="fas fa-print"></i>
                                พิมพ์
                            </button>

                            <button
                                onClick={() => handleSubmit('email')}
                                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium hover:shadow-lg hover:shadow-blue-500/30 transition-all text-sm flex items-center gap-2"
                                disabled={isSending}
                            >
                                {isSending ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        กำลังส่ง...
                                    </>
                                ) : (
                                    <>
                                        <i className="fas fa-paper-plane"></i>
                                        ส่งใบเสนอราคา
                                    </>
                                )}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
