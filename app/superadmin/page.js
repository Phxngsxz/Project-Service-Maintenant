"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth, app } from "../firebaseConfig";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import SuperAdminSidebar from "../components/SuperAdminSidebar";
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
  Users,
  Wrench,
  DollarSign,
  TrendingUp,
  UserCog,
  FileText,
  BarChart3,
  Shield,
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  ArrowRight
} from "lucide-react";

export default function SuperAdminDashboard() {
  const router = useRouter();
  const db = getFirestore(app);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalTechnicians: 0,
    totalRepairs: 0,
    completedRepairs: 0,
    pendingRepairs: 0,
    totalRevenue: 0,
    monthlyRevenue: 0
  });
  const [recentActivity, setRecentActivity] = useState([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.push("/login");
        return;
      }

      // Check if user is superadmin
      const userDoc = await getDocs(query(collection(db, "users"), where("email", "==", currentUser.email)));
      if (!userDoc.empty) {
        const userData = userDoc.docs[0].data();
        if (userData.role !== "superadmin") {
          router.push("/");
          return;
        }
        setUser(currentUser);
        fetchDashboardData();
      } else {
        router.push("/login");
      }
    });

    return () => unsubscribe();
  }, [router, db]);

  // Helper function to safely convert createdAt to Date
  const toDate = (timestamp) => {
    if (!timestamp) return null;
    if (typeof timestamp.toDate === 'function') {
      return timestamp.toDate();
    }
    if (timestamp instanceof Date) {
      return timestamp;
    }
    if (typeof timestamp === 'string') {
      return new Date(timestamp);
    }
    return null;
  };

  const fetchDashboardData = async () => {
    try {
      // Fetch users
      const usersSnapshot = await getDocs(collection(db, "users"));
      const users = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const technicians = users.filter(u => u.role === "admin" || u.role === "superadmin");

      // Fetch repairs
      const repairsSnapshot = await getDocs(collection(db, "repairRequests"));
      const repairs = repairsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const completed = repairs.filter(r => r.status === "completed");
      const pending = repairs.filter(r => r.status === "pending");

      // Fetch quotes for revenue calculation
      const quotesSnapshot = await getDocs(collection(db, "repairQuotes"));
      const quotes = quotesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      const totalRevenue = quotes.reduce((sum, quote) => {
        return sum + (parseFloat(quote.price) || 0);
      }, 0);

      // Calculate monthly revenue (current month)
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const monthlyRevenue = quotes.reduce((sum, quote) => {
        const quoteDate = toDate(quote.createdAt);
        if (quoteDate && quoteDate.getMonth() === currentMonth && quoteDate.getFullYear() === currentYear) {
          return sum + (parseFloat(quote.price) || 0);
        }
        return sum;
      }, 0);

      setStats({
        totalUsers: users.length,
        totalTechnicians: technicians.length,
        totalRepairs: repairs.length,
        completedRepairs: completed.length,
        pendingRepairs: pending.length,
        totalRevenue,
        monthlyRevenue
      });

      // Get recent activity (last 5 users)
      const recentUsers = users
        .sort((a, b) => {
          const dateA = toDate(a.createdAt) || new Date(0);
          const dateB = toDate(b.createdAt) || new Date(0);
          return dateB - dateA;
        })
        .slice(0, 5);

      setRecentActivity(recentUsers);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setIsLoading(false);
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
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2">
                <Shield className="w-8 h-8 text-blue-600" />
                SuperAdmin Dashboard
              </h1>
              <p className="text-gray-500 mt-1">
                ภาพรวมระบบและการจัดการทั้งหมด
              </p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-none shadow-md hover:shadow-lg transition-shadow bg-gradient-to-br from-blue-500 to-blue-600 text-white">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-blue-100">ผู้ใช้ทั้งหมด</CardTitle>
                <Users className="h-4 w-4 text-white" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalUsers}</div>
                <p className="text-xs text-blue-100 mt-1">ลูกค้าในระบบ</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md hover:shadow-lg transition-shadow bg-gradient-to-br from-green-500 to-green-600 text-white">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-green-100">ช่างเทคนิค</CardTitle>
                <UserCog className="h-4 w-4 text-white" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalTechnicians}</div>
                <p className="text-xs text-green-100 mt-1">Admin & SuperAdmin</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md hover:shadow-lg transition-shadow bg-gradient-to-br from-purple-500 to-purple-600 text-white">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-purple-100">งานซ่อมทั้งหมด</CardTitle>
                <Wrench className="h-4 w-4 text-white" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalRepairs}</div>
                <p className="text-xs text-purple-100 mt-1">
                  เสร็จ {stats.completedRepairs} | รอ {stats.pendingRepairs}
                </p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-md hover:shadow-lg transition-shadow bg-gradient-to-br from-orange-500 to-orange-600 text-white">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-orange-100">รายได้เดือนนี้</CardTitle>
                <DollarSign className="h-4 w-4 text-white" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">฿{stats.monthlyRevenue.toLocaleString()}</div>
                <p className="text-xs text-orange-100 mt-1">
                  ทั้งหมด ฿{stats.totalRevenue.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions & Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Quick Actions */}
            <Card className="lg:col-span-1 border-none shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-600" />
                  การดำเนินการด่วน
                </CardTitle>
                <CardDescription>เข้าถึงฟังก์ชันสำคัญได้อย่างรวดเร็ว</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  onClick={() => router.push("/superadmin/users")}
                  className="w-full justify-start bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
                  variant="outline"
                >
                  <Users className="w-4 h-4 mr-2" />
                  จัดการผู้ใช้
                  <ArrowRight className="w-4 h-4 ml-auto" />
                </Button>
                <Button
                  onClick={() => router.push("/superadmin/reports")}
                  className="w-full justify-start bg-green-50 text-green-700 hover:bg-green-100 border border-green-200"
                  variant="outline"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  รายงานประจำเดือน
                  <ArrowRight className="w-4 h-4 ml-auto" />
                </Button>
                <Button
                  onClick={() => router.push("/superadmin/analytics")}
                  className="w-full justify-start bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200"
                  variant="outline"
                >
                  <BarChart3 className="w-4 h-4 mr-2" />
                  วิเคราะห์ข้อมูล
                  <ArrowRight className="w-4 h-4 ml-auto" />
                </Button>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="lg:col-span-2 border-none shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-gray-600" />
                  กิจกรรมล่าสุด
                </CardTitle>
                <CardDescription>ผู้ใช้ที่ลงทะเบียนล่าสุด</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {recentActivity.length > 0 ? (
                    recentActivity.map((activity, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-full ${activity.role === 'admin' ? 'bg-blue-100 text-blue-600' :
                            activity.role === 'superadmin' ? 'bg-red-100 text-red-600' :
                              'bg-gray-100 text-gray-600'
                            }`}>
                            <Users className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{activity.displayName || activity.email}</p>
                            <p className="text-sm text-gray-500">{activity.email}</p>
                          </div>
                        </div>
                        <Badge variant={
                          activity.role === 'superadmin' ? 'destructive' :
                            activity.role === 'admin' ? 'default' :
                              'secondary'
                        }>
                          {activity.role === 'superadmin' ? 'SuperAdmin' :
                            activity.role === 'admin' ? 'ช่าง' : 'ลูกค้า'}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-4">ไม่มีกิจกรรมล่าสุด</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* System Health */}
          <Card className="border-none shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-600" />
                สถานะระบบ
              </CardTitle>
              <CardDescription>ภาพรวมสุขภาพของระบบ</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg border border-green-200">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                  <div>
                    <p className="font-medium text-green-900">ระบบทำงานปกติ</p>
                    <p className="text-sm text-green-600">Database Connected</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <Activity className="w-8 h-8 text-blue-600" />
                  <div>
                    <p className="font-medium text-blue-900">ผู้ใช้ออนไลน์</p>
                    <p className="text-sm text-blue-600">Real-time Updates Active</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-purple-50 rounded-lg border border-purple-200">
                  <BarChart3 className="w-8 h-8 text-purple-600" />
                  <div>
                    <p className="font-medium text-purple-900">ประสิทธิภาพดี</p>
                    <p className="text-sm text-purple-600">Response Time: Fast</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}