"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth, app } from "../../firebaseConfig";
import { getFirestore, collection, getDocs, updateDoc, doc, query, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import SuperAdminSidebar from "../../components/SuperAdminSidebar";
import Navbar from "../../components/Navbar";
import Swal from "sweetalert2";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Users,
    Search,
    User,
    Ban,
    CheckCircle,
    Filter
} from "lucide-react";

export default function UserManagement() {
    const router = useRouter();
    const db = getFirestore(app);
    const [currentUser, setCurrentUser] = useState(null);
    const [users, setUsers] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [roleFilter, setRoleFilter] = useState("all");

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                router.push("/login");
                return;
            }

            const userDoc = await getDocs(query(collection(db, "users"), where("email", "==", user.email)));
            if (!userDoc.empty) {
                const userData = userDoc.docs[0].data();
                if (userData.role !== "superadmin") {
                    router.push("/");
                    return;
                }
                setCurrentUser(user);
                fetchUsers();
            } else {
                router.push("/login");
            }
        });

        return () => unsubscribe();
    }, [router, db]);

    const fetchUsers = async () => {
        try {
            const usersSnapshot = await getDocs(collection(db, "users"));
            const usersData = usersSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setUsers(usersData);
            setFilteredUsers(usersData);
        } catch (error) {
            console.error("Error fetching users:", error);
            Swal.fire({
                icon: "error",
                title: "เกิดข้อผิดพลาด",
                text: "ไม่สามารถดึงข้อมูลผู้ใช้ได้"
            });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let filtered = users;

        if (searchTerm) {
            filtered = filtered.filter(user =>
                user.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                user.email?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        if (roleFilter !== "all") {
            filtered = filtered.filter(user => user.role === roleFilter);
        }

        setFilteredUsers(filtered);
    }, [searchTerm, roleFilter, users]);

    const handleRoleChange = async (userId, newRole) => {
        const result = await Swal.fire({
            title: "เปลี่ยนบทบาทผู้ใช้?",
            text: `คุณต้องการเปลี่ยนบทบาทเป็น ${getRoleLabel(newRole)} ใช่หรือไม่?`,
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "ยืนยัน",
            cancelButtonText: "ยกเลิก"
        });

        if (result.isConfirmed) {
            try {
                await updateDoc(doc(db, "users", userId), {
                    role: newRole,
                    updatedAt: new Date()
                });

                setUsers(users.map(user =>
                    user.id === userId ? { ...user, role: newRole } : user
                ));

                Swal.fire({
                    icon: "success",
                    title: "สำเร็จ",
                    text: "เปลี่ยนบทบาทผู้ใช้เรียบร้อยแล้ว",
                    timer: 1500,
                    showConfirmButton: false
                });
            } catch (error) {
                console.error("Error updating role:", error);
                Swal.fire({
                    icon: "error",
                    title: "เกิดข้อผิดพลาด",
                    text: "ไม่สามารถเปลี่ยนบทบาทได้"
                });
            }
        }
    };

    const handleToggleStatus = async (userId, currentStatus) => {
        const newStatus = currentStatus === "active" ? "suspended" : "active";
        const actionText = newStatus === "suspended" ? "ระงับ" : "เปิดใช้งาน";

        const result = await Swal.fire({
            title: `${actionText}บัญชีผู้ใช้?`,
            text: `คุณต้องการ${actionText}บัญชีนี้ใช่หรือไม่?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: newStatus === "suspended" ? "#d33" : "#3085d6",
            cancelButtonColor: "#6c757d",
            confirmButtonText: "ยืนยัน",
            cancelButtonText: "ยกเลิก"
        });

        if (result.isConfirmed) {
            try {
                await updateDoc(doc(db, "users", userId), {
                    status: newStatus,
                    updatedAt: new Date()
                });

                setUsers(users.map(user =>
                    user.id === userId ? { ...user, status: newStatus } : user
                ));

                Swal.fire({
                    icon: "success",
                    title: "สำเร็จ",
                    text: `${actionText}บัญชีเรียบร้อยแล้ว`,
                    timer: 1500,
                    showConfirmButton: false
                });
            } catch (error) {
                console.error("Error updating status:", error);
                Swal.fire({
                    icon: "error",
                    title: "เกิดข้อผิดพลาด",
                    text: "ไม่สามารถอัปเดตสถานะได้"
                });
            }
        }
    };

    const getRoleLabel = (role) => {
        switch (role) {
            case "superadmin": return "SuperAdmin";
            case "admin": return "ช่างเทคนิค";
            case "user": return "ลูกค้า";
            default: return role;
        }
    };

    if (isLoading) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="flex flex-col items-center space-y-4">
                    <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-gray-500">กำลังโหลดข้อมูล...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden">
            <SuperAdminSidebar />
            <div className="flex-1 flex flex-col">
                <Navbar />

                <main className="flex-1 overflow-auto p-4 md:p-8 space-y-6">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                            <h1 className="text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2">
                                <Users className="w-8 h-8 text-blue-600" />
                                จัดการผู้ใช้
                            </h1>
                            <p className="text-gray-500 mt-1">
                                จัดการบัญชีผู้ใช้และบทบาทในระบบ
                            </p>
                        </div>
                    </div>

                    <Card className="border-none shadow-md">
                        <CardHeader>
                            <CardTitle className="text-lg">ค้นหาและกรอง</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col md:flex-row gap-4">
                                <div className="flex-1 relative">
                                    <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                                    <Input
                                        placeholder="ค้นหาด้วยชื่อหรืออีเมล..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        variant={roleFilter === "all" ? "default" : "outline"}
                                        onClick={() => setRoleFilter("all")}
                                        size="sm"
                                    >
                                        <Filter className="w-4 h-4 mr-2" />
                                        ทั้งหมด ({users.length})
                                    </Button>
                                    <Button
                                        variant={roleFilter === "user" ? "default" : "outline"}
                                        onClick={() => setRoleFilter("user")}
                                        size="sm"
                                    >
                                        ลูกค้า ({users.filter(u => u.role === "user").length})
                                    </Button>
                                    <Button
                                        variant={roleFilter === "admin" ? "default" : "outline"}
                                        onClick={() => setRoleFilter("admin")}
                                        size="sm"
                                    >
                                        ช่าง ({users.filter(u => u.role === "admin").length})
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none shadow-md">
                        <CardHeader>
                            <CardTitle>รายการผู้ใช้ ({filteredUsers.length})</CardTitle>
                            <CardDescription>จัดการบทบาทและสถานะของผู้ใช้</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="bg-gray-50 border-b">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                ผู้ใช้
                                            </th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                บทบาท
                                            </th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                สถานะ
                                            </th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                การดำเนินการ
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredUsers.map((user) => (
                                            <tr key={user.id} className="hover:bg-gray-50">
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                                                            <User className="h-5 w-5 text-blue-600" />
                                                        </div>
                                                        <div className="ml-4">
                                                            <div className="text-sm font-medium text-gray-900">
                                                                {user.displayName || "ไม่ระบุชื่อ"}
                                                            </div>
                                                            <div className="text-sm text-gray-500">{user.email}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <select
                                                        value={user.role || "user"}
                                                        onChange={(e) => handleRoleChange(user.id, e.target.value)}
                                                        className="text-sm border rounded px-2 py-1"
                                                        disabled={user.email === currentUser?.email}
                                                    >
                                                        <option value="user">ลูกค้า</option>
                                                        <option value="admin">ช่างเทคนิค</option>
                                                        <option value="superadmin">SuperAdmin</option>
                                                    </select>
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <Badge variant={user.status === "suspended" ? "destructive" : "default"}>
                                                        {user.status === "suspended" ? "ระงับ" : "ใช้งาน"}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap text-sm">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleToggleStatus(user.id, user.status || "active")}
                                                        disabled={user.email === currentUser?.email}
                                                        className={user.status === "suspended" ? "text-green-600 hover:text-green-700" : "text-red-600 hover:text-red-700"}
                                                    >
                                                        {user.status === "suspended" ? (
                                                            <>
                                                                <CheckCircle className="w-4 h-4 mr-1" />
                                                                เปิดใช้งาน
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Ban className="w-4 h-4 mr-1" />
                                                                ระงับ
                                                            </>
                                                        )}
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {filteredUsers.length === 0 && (
                                    <div className="text-center py-8 text-gray-500">
                                        ไม่พบผู้ใช้ที่ตรงกับเงื่อนไขการค้นหา
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </main>
            </div>
        </div>
    );
}
