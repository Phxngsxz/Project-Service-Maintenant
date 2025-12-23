"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth, app } from "../../firebaseConfig";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import SuperAdminSidebar from "../../components/SuperAdminSidebar";
import Navbar from "../../components/Navbar";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    BarChart3,
    TrendingUp,
    Users,
    Smartphone,
    DollarSign
} from "lucide-react";

export default function Analytics() {
    const router = useRouter();
    const db = getFirestore(app);
    const [currentUser, setCurrentUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [analyticsData, setAnalyticsData] = useState({
        monthlyTrends: [],
        deviceStats: [],
        revenueByMonth: [],
        customerRetention: 0
    });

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
                fetchAnalyticsData();
            } else {
                router.push("/login");
            }
        });

        return () => unsubscribe();
    }, [router, db]);

    const fetchAnalyticsData = async () => {
        try {
            const repairsSnapshot = await getDocs(collection(db, "repairRequests"));
            const repairs = repairsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            const monthlyTrends = [];
            for (let i = 5; i >= 0; i--) {
                const date = new Date();
                date.setMonth(date.getMonth() - i);
                const month = date.getMonth();
                const year = date.getFullYear();

                const monthRepairs = repairs.filter(r => {
                    const repairDate = toDate(r.createdAt);
                    return repairDate && repairDate.getMonth() === month && repairDate.getFullYear() === year;
                });

                monthlyTrends.push({
                    month: date.toLocaleDateString('th-TH', { month: 'short' }),
                    count: monthRepairs.length
                });
            }

            const deviceStats = {};
            repairs.forEach(repair => {
                const device = repair.deviceType || "อื่นๆ";
                if (!deviceStats[device]) {
                    deviceStats[device] = 0;
                }
                deviceStats[device]++;
            });

            const deviceStatsArray = Object.entries(deviceStats)
                .map(([device, count]) => ({ device, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            const quotesSnapshot = await getDocs(collection(db, "repairQuotes"));
            const quotes = quotesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            const revenueByMonth = [];
            for (let i = 5; i >= 0; i--) {
                const date = new Date();
                date.setMonth(date.getMonth() - i);
                const month = date.getMonth();
                const year = date.getFullYear();

                const monthQuotes = quotes.filter(q => {
                    const quoteDate = toDate(q.createdAt);
                    return quoteDate && quoteDate.getMonth() === month && quoteDate.getFullYear() === year;
                });

                const revenue = monthQuotes.reduce((sum, q) => sum + (parseFloat(q.price) || 0), 0);

                revenueByMonth.push({
                    month: date.toLocaleDateString('th-TH', { month: 'short' }),
                    revenue
                });
            }

            const userRepairCounts = {};
            repairs.forEach(repair => {
                const userId = repair.userId;
                if (!userRepairCounts[userId]) {
                    userRepairCounts[userId] = 0;
                }
                userRepairCounts[userId]++;
            });

            const repeatCustomers = Object.values(userRepairCounts).filter(count => count > 1).length;
            const totalCustomers = Object.keys(userRepairCounts).length;
            const customerRetention = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;

            setAnalyticsData({
                monthlyTrends,
                deviceStats: deviceStatsArray,
                revenueByMonth,
                customerRetention
            });
        } catch (error) {
            console.error("Error fetching analytics data:", error);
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

    const maxMonthlyCount = Math.max(...analyticsData.monthlyTrends.map(m => m.count), 1);
    const maxRevenue = Math.max(...analyticsData.revenueByMonth.map(m => m.revenue), 1);

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden">
            <SuperAdminSidebar />
            <div className="flex-1 flex flex-col">
                <Navbar />

                <main className="flex-1 overflow-auto p-4 md:p-8 space-y-6">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2">
                            <BarChart3 className="w-8 h-8 text-blue-600" />
                            วิเคราะห์ข้อมูล
                        </h1>
                        <p className="text-gray-500 mt-1">
                            สถิติและแนวโน้มของธุรกิจ
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Card className="border-none shadow-md bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                            <CardHeader>
                                <CardTitle className="text-sm font-medium text-blue-100">อัตราลูกค้าประจำ</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{analyticsData.customerRetention.toFixed(1)}%</div>
                                <p className="text-xs text-blue-100 mt-1">ลูกค้าที่กลับมาใช้บริการซ้ำ</p>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md bg-gradient-to-br from-green-500 to-green-600 text-white">
                            <CardHeader>
                                <CardTitle className="text-sm font-medium text-green-100">รายได้เฉลี่ย/เดือน</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">
                                    ฿{(analyticsData.revenueByMonth.reduce((sum, m) => sum + m.revenue, 0) / 6).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                </div>
                                <p className="text-xs text-green-100 mt-1">6 เดือนที่ผ่านมา</p>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md bg-gradient-to-br from-purple-500 to-purple-600 text-white">
                            <CardHeader>
                                <CardTitle className="text-sm font-medium text-purple-100">งานซ่อมเฉลี่ย/เดือน</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">
                                    {(analyticsData.monthlyTrends.reduce((sum, m) => sum + m.count, 0) / 6).toFixed(0)}
                                </div>
                                <p className="text-xs text-purple-100 mt-1">รายการ</p>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card className="border-none shadow-md">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <TrendingUp className="w-5 h-5 text-blue-600" />
                                    แนวโน้มงานซ่อม (6 เดือน)
                                </CardTitle>
                                <CardDescription>จำนวนงานซ่อมแต่ละเดือน</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {analyticsData.monthlyTrends.map((item, index) => (
                                        <div key={index} className="space-y-1">
                                            <div className="flex justify-between text-sm">
                                                <span className="font-medium">{item.month}</span>
                                                <span className="text-gray-600">{item.count} งาน</span>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-2">
                                                <div
                                                    className="bg-blue-600 h-2 rounded-full transition-all"
                                                    style={{ width: `${(item.count / maxMonthlyCount) * 100}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <DollarSign className="w-5 h-5 text-green-600" />
                                    รายได้ (6 เดือน)
                                </CardTitle>
                                <CardDescription>รายได้แต่ละเดือน</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {analyticsData.revenueByMonth.map((item, index) => (
                                        <div key={index} className="space-y-1">
                                            <div className="flex justify-between text-sm">
                                                <span className="font-medium">{item.month}</span>
                                                <span className="text-gray-600">฿{item.revenue.toLocaleString()}</span>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-2">
                                                <div
                                                    className="bg-green-600 h-2 rounded-full transition-all"
                                                    style={{ width: `${(item.revenue / maxRevenue) * 100}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md lg:col-span-2">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Smartphone className="w-5 h-5 text-purple-600" />
                                    อุปกรณ์ยอดนิยม (Top 5)
                                </CardTitle>
                                <CardDescription>อุปกรณ์ที่ถูกซ่อมมากที่สุด</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                                    {analyticsData.deviceStats.map((device, index) => (
                                        <div key={index} className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg border border-purple-200">
                                            <div className="text-3xl font-bold text-purple-600">{device.count}</div>
                                            <div className="text-sm text-gray-600 mt-1">{device.device}</div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </div>
    );
}
