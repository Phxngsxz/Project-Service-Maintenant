"use client";

import { useState, useEffect, useRef } from "react";
import { getFirestore, doc, updateDoc, getDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { auth } from "../firebaseConfig";
import Swal from "sweetalert2";
import { motion, AnimatePresence } from "framer-motion";
import { X, Camera, User, Phone, MapPin, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function EditProfileModal({ isOpen, onClose, user, onUpdate }) {
    const [formData, setFormData] = useState({
        displayName: "",
        phoneNumber: "",
        address: "",
        photoURL: ""
    });
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const fileInputRef = useRef(null);
    const db = getFirestore();

    useEffect(() => {
        if (isOpen && user) {
            const fetchUserData = async () => {
                try {
                    const userDoc = await getDoc(doc(db, "users", user.uid));
                    if (userDoc.exists()) {
                        const data = userDoc.data();
                        setFormData({
                            displayName: data.displayName || user.displayName || "",
                            phoneNumber: data.phoneNumber || "",
                            address: data.address || "",
                            photoURL: data.photoURL || user.photoURL || ""
                        });
                    }
                } catch (error) {
                    console.error("Error fetching user data:", error);
                }
            };
            fetchUserData();
            setPreviewUrl("");
            setSelectedFile(null);
        }
    }, [isOpen, user, db]);

    const handleFileChange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            Swal.fire({
                icon: 'error',
                title: 'ไฟล์มีขนาดใหญ่เกินไป',
                text: 'กรุณาเลือกรูปภาพขนาดไม่เกิน 5MB'
            });
            return;
        }

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        const objUrl = URL.createObjectURL(file);
        setSelectedFile(file);
        setPreviewUrl(objUrl);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            let photoURLToSave = formData.photoURL;

            if (selectedFile) {
                const idToken = await auth.currentUser.getIdToken(true);
                const uploadData = new FormData();
                uploadData.append('file', selectedFile);

                const response = await fetch('/api/upload-avatar', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${idToken}`
                    },
                    body: uploadData
                });

                if (!response.ok) throw new Error('Upload failed');

                const result = await response.json();
                photoURLToSave = result.url;
            }

            await updateDoc(doc(db, "users", user.uid), {
                displayName: formData.displayName,
                phoneNumber: formData.phoneNumber,
                address: formData.address,
                photoURL: photoURLToSave,
                updatedAt: new Date()
            });

            if (auth.currentUser) {
                await updateProfile(auth.currentUser, {
                    displayName: formData.displayName,
                    photoURL: photoURLToSave
                });
            }

            if (onUpdate) onUpdate();

            Swal.fire({
                icon: 'success',
                title: 'บันทึกสำเร็จ',
                text: 'ข้อมูลโปรไฟล์ของคุณถูกอัปเดตแล้ว',
                timer: 1500,
                showConfirmButton: false
            });

            onClose();

        } catch (error) {
            console.error("Error updating profile:", error);
            Swal.fire({
                icon: 'error',
                title: 'เกิดข้อผิดพลาด',
                text: 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง'
            });
        } finally {
            setIsLoading(false);
        }
    };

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
                        className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden"
                    >
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50">
                            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <User className="w-5 h-5 text-blue-600" />
                                แก้ไขโปรไฟล์
                            </h2>
                            <button
                                onClick={onClose}
                                className="p-2 hover:bg-white/50 rounded-full transition-colors"
                            >
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6">
                            <div className="flex flex-col items-center gap-4">
                                <div className="relative group">
                                    <Avatar className="w-28 h-28 border-4 border-white shadow-lg ring-2 ring-blue-100">
                                        <AvatarImage src={previewUrl || formData.photoURL} className="object-cover" />
                                        <AvatarFallback className="bg-blue-50 text-blue-500 text-2xl">
                                            {formData.displayName?.charAt(0)?.toUpperCase() || "U"}
                                        </AvatarFallback>
                                    </Avatar>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="absolute bottom-0 right-0 p-2 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-transform hover:scale-105"
                                    >
                                        <Camera className="w-4 h-4" />
                                    </button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                </div>
                                <p className="text-sm text-gray-500">คลิกที่รูปกล้องเพื่อเปลี่ยนรูปโปรไฟล์</p>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="displayName">ชื่อ-นามสกุล</Label>
                                    <div className="relative">
                                        <User className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                                        <Input
                                            id="displayName"
                                            value={formData.displayName}
                                            onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                                            className="pl-9"
                                            placeholder="ชื่อของคุณ"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="phoneNumber">เบอร์โทรศัพท์</Label>
                                    <div className="relative">
                                        <Phone className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                                        <Input
                                            id="phoneNumber"
                                            value={formData.phoneNumber}
                                            onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                                            className="pl-9"
                                            placeholder="08x-xxx-xxxx"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="address">ที่อยู่</Label>
                                    <div className="relative">
                                        <MapPin className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                                        <Textarea
                                            id="address"
                                            value={formData.address}
                                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                            className="pl-9 min-h-[80px]"
                                            placeholder="ที่อยู่สำหรับจัดส่งหรือติดต่อ"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t">
                                <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
                                    ยกเลิก
                                </Button>
                                <Button type="submit" className="bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
                                    {isLoading ? (
                                        <>
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                            กำลังบันทึก...
                                        </>
                                    ) : (
                                        <>
                                            <Save className="w-4 h-4 mr-2" />
                                            บันทึกข้อมูล
                                        </>
                                    )}
                                </Button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
