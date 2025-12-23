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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    FileText,
    Download,
    Calendar,
    TrendingUp,
    DollarSign,
    Users,
    Wrench,
    Star,
    ChevronLeft,
    ChevronRight
} from "lucide-react";

export default function Reports() {
    const router = useRouter();
    const db = getFirestore(app);
    const [currentUser, setCurrentUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [reportData, setReportData] = useState({
        totalRepairs: 0,
        completedRepairs: 0,
        pendingRepairs: 0,
        totalRevenue: 0,
        averageRating: 0,
        topTechnicians: [],
        deviceBreakdown: [],
        technicianNames: {}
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
                fetchReportData();
            } else {
                router.push("/login");
            }
        });

        return () => unsubscribe();
    }, [router, db]);

    useEffect(() => {
        if (currentUser) {
            fetchReportData();
        }
    }, [selectedMonth, selectedYear, currentUser]);

    const fetchReportData = async () => {
        setIsLoading(true);
        try {
            const repairsSnapshot = await getDocs(collection(db, "repairRequests"));
            const repairs = repairsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            const monthlyRepairs = repairs.filter(repair => {
                const repairDate = toDate(repair.createdAt);
                return repairDate &&
                    repairDate.getMonth() === selectedMonth &&
                    repairDate.getFullYear() === selectedYear;
            });

            const completed = monthlyRepairs.filter(r => r.status === "completed");
            const pending = monthlyRepairs.filter(r => r.status === "pending");

            const quotesSnapshot = await getDocs(collection(db, "repairQuotes"));
            const quotes = quotesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            const monthlyQuotes = quotes.filter(quote => {
                const quoteDate = toDate(quote.createdAt);
                return quoteDate &&
                    quoteDate.getMonth() === selectedMonth &&
                    quoteDate.getFullYear() === selectedYear;
            });

            const totalRevenue = monthlyQuotes.reduce((sum, quote) => sum + (parseFloat(quote.price) || 0), 0);

            const evaluationsSnapshot = await getDocs(collection(db, "serviceEvaluations"));
            const evaluations = evaluationsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            const monthlyEvaluations = evaluations.filter(evaluation => {
                const evalDate = toDate(evaluation.createdAt);
                return evalDate &&
                    evalDate.getMonth() === selectedMonth &&
                    evalDate.getFullYear() === selectedYear;
            });

            const averageRating = monthlyEvaluations.length > 0
                ? monthlyEvaluations.reduce((sum, evaluation) => sum + (evaluation.rating || 0), 0) / monthlyEvaluations.length
                : 0;

            // Fetch all users to get technician names
            const usersSnapshot = await getDocs(collection(db, "users"));
            const users = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Create a map of userId to displayName
            const technicianNames = {};
            users.forEach(user => {
                if (user.role === "admin" || user.role === "superadmin") {
                    technicianNames[user.id] = user.displayName || user.email || "ไม่ระบุชื่อ";
                }
            });

            const technicianStats = {};
            completed.forEach(repair => {
                const techId = repair.assignedTo || "unassigned";
                if (!technicianStats[techId]) {
                    technicianStats[techId] = { count: 0, techId };
                }
                technicianStats[techId].count++;
            });

            const topTechnicians = Object.values(technicianStats)
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            const deviceStats = {};
            monthlyRepairs.forEach(repair => {
                const device = repair.deviceType || "อื่นๆ";
                if (!deviceStats[device]) {
                    deviceStats[device] = 0;
                }
                deviceStats[device]++;
            });

            const deviceBreakdown = Object.entries(deviceStats)
                .map(([device, count]) => ({ device, count }))
                .sort((a, b) => b.count - a.count);

            setReportData({
                totalRepairs: monthlyRepairs.length,
                completedRepairs: completed.length,
                pendingRepairs: pending.length,
                totalRevenue,
                averageRating,
                topTechnicians,
                deviceBreakdown,
                technicianNames
            });
        } catch (error) {
            console.error("Error fetching report data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePreviousMonth = () => {
        if (selectedMonth === 0) {
            setSelectedMonth(11);
            setSelectedYear(selectedYear - 1);
        } else {
            setSelectedMonth(selectedMonth - 1);
        }
    };

    const handleNextMonth = () => {
        if (selectedMonth === 11) {
            setSelectedMonth(0);
            setSelectedYear(selectedYear + 1);
        } else {
            setSelectedMonth(selectedMonth + 1);
        }
    };

    const getMonthName = (month) => {
        const months = [
            "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
            "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
        ];
        return months[month];
    };

    const handleExportReport = () => {
        // Create Excel-compatible CSV with UTF-8 BOM
        const BOM = "\uFEFF";

        // Helper function to get technician name
        const getTechnicianName = (techId) => {
            if (techId === "unassigned") return "ยังไม่มีช่างรับผิดชอบ";
            return reportData.technicianNames[techId] || techId;
        };

        let csvContent = BOM;
        csvContent += `รายงานประจำเดือน ${getMonthName(selectedMonth)} ${selectedYear + 543}\n\n`;

        // Summary section
        csvContent += "สรุปภาพรวม\n";
        csvContent += "รายการ,จำนวน\n";
        csvContent += `งานซ่อมทั้งหมด,${reportData.totalRepairs}\n`;
        csvContent += `งานที่เสร็จสิ้น,${reportData.completedRepairs}\n`;
        csvContent += `งานที่รอดำเนินการ,${reportData.pendingRepairs}\n`;
        csvContent += `รายได้รวม,${reportData.totalRevenue}\n`;
        csvContent += `คะแนนเฉลี่ย,${reportData.averageRating.toFixed(2)}/5\n\n`;

        // Top technicians section
        csvContent += "ช่างที่ทำงานมากที่สุด\n";
        csvContent += "อันดับ,ชื่อช่าง,จำนวนงาน\n";
        reportData.topTechnicians.forEach((tech, index) => {
            const techName = getTechnicianName(tech.techId);
            csvContent += `${index + 1},${techName},${tech.count}\n`;
        });
        csvContent += "\n";

        // Device breakdown section
        csvContent += "อุปกรณ์ที่ซ่อมมากที่สุด\n";
        csvContent += "อันดับ,ประเภทอุปกรณ์,จำนวน\n";
        reportData.deviceBreakdown.forEach((device, index) => {
            csvContent += `${index + 1},${device.device},${device.count}\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `รายงาน_${getMonthName(selectedMonth)}_${selectedYear + 543}.csv`;
        link.click();
        URL.revokeObjectURL(url);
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
                                <FileText className="w-8 h-8 text-blue-600" />
                                รายงานประจำเดือน
                            </h1>
                            <p className="text-gray-500 mt-1">
                                สรุปผลการดำเนินงานและสถิติต่างๆ
                            </p>
                        </div>
                        <Button onClick={handleExportReport} className="bg-green-600 hover:bg-green-700">
                            <Download className="w-4 h-4 mr-2" />
                            ดาวน์โหลด Excel
                        </Button>
                    </div>

                    <Card className="border-none shadow-md">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <Button variant="outline" onClick={handlePreviousMonth}>
                                    <ChevronLeft className="w-4 h-4" />
                                </Button>
                                <div className="text-center">
                                    <div className="flex items-center gap-2 justify-center">
                                        <Calendar className="w-5 h-5 text-blue-600" />
                                        <h2 className="text-xl font-bold">
                                            {getMonthName(selectedMonth)} {selectedYear + 543}
                                        </h2>
                                    </div>
                                </div>
                                <Button variant="outline" onClick={handleNextMonth}>
                                    <ChevronRight className="w-4 h-4" />
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <Card className="border-none shadow-md">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-gray-500">งานซ่อมทั้งหมด</CardTitle>
                                <Wrench className="h-4 w-4 text-blue-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-gray-800">{reportData.totalRepairs}</div>
                                <p className="text-xs text-gray-400 mt-1">รายการ</p>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-gray-500">งานเสร็จสิ้น</CardTitle>
                                <TrendingUp className="h-4 w-4 text-green-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-green-600">{reportData.completedRepairs}</div>
                                <p className="text-xs text-gray-400 mt-1">
                                    {reportData.totalRepairs > 0
                                        ? `${((reportData.completedRepairs / reportData.totalRepairs) * 100).toFixed(1)}%`
                                        : '0%'}
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-gray-500">รายได้</CardTitle>
                                <DollarSign className="h-4 w-4 text-orange-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-orange-600">
                                    ฿{reportData.totalRevenue.toLocaleString()}
                                </div>
                                <p className="text-xs text-gray-400 mt-1">บาท</p>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium text-gray-500">คะแนนเฉลี่ย</CardTitle>
                                <Star className="h-4 w-4 text-yellow-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-yellow-600">
                                    {reportData.averageRating.toFixed(2)}
                                </div>
                                <p className="text-xs text-gray-400 mt-1">จาก 5.00</p>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card className="border-none shadow-md">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Users className="w-5 h-5 text-blue-600" />
                                    ช่างที่ทำงานมากที่สุด
                                </CardTitle>
                                <CardDescription>Top 5 ช่างเทคนิคประจำเดือนนี้</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {reportData.topTechnicians.length > 0 ? (
                                        reportData.topTechnicians.map((tech, index) => {
                                            const techName = tech.techId === "unassigned"
                                                ? "ยังไม่มีช่างรับผิดชอบ"
                                                : reportData.technicianNames[tech.techId] || tech.techId;
                                            return (
                                                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-600 rounded-full font-bold">
                                                            {index + 1}
                                                        </div>
                                                        <span className="font-medium">{techName}</span>
                                                    </div>
                                                    <Badge variant="default">{tech.count} งาน</Badge>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="text-center text-gray-500 py-4">ไม่มีข้อมูล</p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-md">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Wrench className="w-5 h-5 text-purple-600" />
                                    อุปกรณ์ที่ซ่อมมากที่สุด
                                </CardTitle>
                                <CardDescription>สถิติประเภทอุปกรณ์</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {reportData.deviceBreakdown.length > 0 ? (
                                        reportData.deviceBreakdown.slice(0, 5).map((device, index) => (
                                            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <span className="font-medium">{device.device}</span>
                                                <Badge variant="secondary">{device.count} เครื่อง</Badge>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-center text-gray-500 py-4">ไม่มีข้อมูล</p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </div>
    );
}
