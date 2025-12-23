"use client";

import { useState, useEffect } from "react";
import { auth, app } from "../firebaseConfig";
import { getFirestore, collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Wrench,
  CheckCircle,
  Clock,
  AlertCircle,
  LogOut,
  Plus,
  ArrowRight,
  Laptop,
  Smartphone,
  Tablet
} from "lucide-react";

export default function UserPage() {
  const router = useRouter();
  const db = getFirestore(app);
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    inProgress: 0,
    completed: 0,
    pending: 0
  });
  const [recentRepairs, setRecentRepairs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/login");
      } else {
        setUser(currentUser);
        fetchUserData(currentUser.uid);
      }
    });

    return () => unsubscribe();
  }, [router]);

  const fetchUserData = async (userId) => {
    try {
      const q = query(
        collection(db, "repairRequests"),
        where("userId", "==", userId),
        orderBy("createdAt", "desc")
      );

      const querySnapshot = await getDocs(q);
      const repairs = [];
      let total = 0;
      let inProgress = 0;
      let completed = 0;
      let pending = 0;

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        repairs.push({ id: doc.id, ...data });

        total++;
        if (data.status === "completed") completed++;
        else if (data.status === "pending") pending++;
        else inProgress++; // quoted, in_progress, etc.
      });

      setStats({ total, inProgress, completed, pending });
      setRecentRepairs(repairs.slice(0, 5)); // Get top 5 recent
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await auth.signOut();
    router.push("/login");
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800 border-green-200";
      case "in_progress": return "bg-blue-100 text-blue-800 border-blue-200";
      case "pending": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "quoted": return "bg-purple-100 text-purple-800 border-purple-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case "completed": return "เสร็จสิ้น";
      case "in_progress": return "กำลังซ่อม";
      case "pending": return "รอดำเนินการ";
      case "quoted": return "เสนอราคาแล้ว";
      default: return status;
    }
  };

  const getDeviceIcon = (type) => {
    if (!type) return <Wrench className="w-5 h-5" />;
    const lowerType = type.toLowerCase();
    if (lowerType.includes("computer") || lowerType.includes("pc") || lowerType.includes("laptop")) return <Laptop className="w-5 h-5" />;
    if (lowerType.includes("phone") || lowerType.includes("mobile")) return <Smartphone className="w-5 h-5" />;
    if (lowerType.includes("tablet") || lowerType.includes("ipad")) return <Tablet className="w-5 h-5" />;
    return <Wrench className="w-5 h-5" />;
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
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />

        <main className="flex-1 overflow-auto p-4 md:p-8 space-y-6">
          {/* Welcome Section */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
                สวัสดี, {user?.displayName || "คุณลูกค้า"} 👋
              </h1>
              <p className="text-gray-500 mt-1">
                ติดตามสถานะการซ่อมและประวัติการใช้บริการของคุณได้ที่นี่
              </p>
            </div>
            <Button
              onClick={() => router.push("/user/repair-requests")}
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200"
            >
              <Plus className="w-4 h-4 mr-2" />
              แจ้งซ่อมใหม่
            </Button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-none shadow-md hover:shadow-lg transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-gray-500">งานซ่อมทั้งหมด</CardTitle>
                <Wrench className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-gray-800">{stats.total}</div>
                <p className="text-xs text-gray-400 mt-1">รายการ</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md hover:shadow-lg transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-gray-500">กำลังดำเนินการ</CardTitle>
                <Clock className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">{stats.inProgress + stats.pending}</div>
                <p className="text-xs text-gray-400 mt-1">รายการ</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md hover:shadow-lg transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-gray-500">เสร็จสิ้นแล้ว</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
                <p className="text-xs text-gray-400 mt-1">รายการ</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md hover:shadow-lg transition-shadow bg-gradient-to-br from-blue-500 to-blue-600 text-white">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-blue-100">สถานะล่าสุด</CardTitle>
                <AlertCircle className="h-4 w-4 text-white" />
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold truncate">
                  {recentRepairs.length > 0
                    ? getStatusLabel(recentRepairs[0].status)
                    : "ไม่มีรายการ"}
                </div>
                <p className="text-xs text-blue-100 mt-1">
                  {recentRepairs.length > 0
                    ? `อัปเดตเมื่อ ${new Date(recentRepairs[0].updatedAt?.toDate() || recentRepairs[0].createdAt?.toDate()).toLocaleDateString('th-TH')}`
                    : "พร้อมให้บริการ"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Recent Repairs Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent List */}
            <Card className="lg:col-span-2 border-none shadow-md">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>รายการซ่อมล่าสุด</CardTitle>
                  <CardDescription>ติดตามความคืบหน้างานซ่อมของคุณ</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => router.push("/user/repair-status")}>
                  ดูทั้งหมด <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentRepairs.length > 0 ? (
                    recentRepairs.map((repair) => (
                      <div
                        key={repair.id}
                        className="flex items-center justify-between p-4 bg-white border rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => router.push("/user/repair-status")}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`p-3 rounded-full ${repair.status === 'completed' ? 'bg-green-100 text-green-600' :
                            repair.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                              'bg-blue-100 text-blue-600'
                            }`}>
                            {getDeviceIcon(repair.deviceType)}
                          </div>
                          <div>
                            <h4 className="font-medium text-gray-900">{repair.deviceType} {repair.model && `- ${repair.model}`}</h4>
                            <p className="text-sm text-gray-500 line-clamp-1">{repair.description}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <Badge className={`${getStatusColor(repair.status)} border`}>
                            {getStatusLabel(repair.status)}
                          </Badge>
                          <span className="text-xs text-gray-400">
                            {repair.createdAt?.toDate().toLocaleDateString('th-TH')}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-10 text-gray-500">
                      <Wrench className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>ยังไม่มีประวัติการซ่อม</p>
                      <Button
                        variant="link"
                        onClick={() => router.push("/user/repair-requests")}
                        className="text-blue-500"
                      >
                        เริ่มแจ้งซ่อมรายการแรก
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Quick Tips / Promo */}
            <Card className="border-none shadow-md bg-gradient-to-br from-gray-900 to-gray-800 text-white">
              <CardHeader>
                <CardTitle>บริการของเรา</CardTitle>
                <CardDescription className="text-gray-400">
                  เราดูแลอุปกรณ์ของคุณด้วยความใส่ใจ
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm">รับประกันงานซ่อม</h4>
                    <p className="text-xs text-gray-400">อุ่นใจด้วยการรับประกัน 30 วัน</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <Clock className="w-4 h-4 text-blue-400" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm">รวดเร็ว ทันใจ</h4>
                    <p className="text-xs text-gray-400">แจ้งประเมินราคาภายใน 24 ชม.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <Wrench className="w-4 h-4 text-orange-400" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm">ช่างผู้เชี่ยวชาญ</h4>
                    <p className="text-xs text-gray-400">ประสบการณ์มากกว่า 10 ปี</p>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-gray-700">
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => router.push("/user/repair-status")}
                  >
                    ติดต่อสอบถาม
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
