"use client";

import { auth, db as firestoreDb } from "../firebaseConfig";
import { useRouter } from "next/navigation";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { useState, useEffect } from "react";
import {
  getFirestore,
  collection,
  onSnapshot,
  doc as firestoreDoc,
  getDoc,
} from "firebase/firestore";

export default function AdminPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [totalUsers, setTotalUsers] = useState(0);
  const [totalRequests, setTotalRequests] = useState(0);
  const [todayActivities, setTodayActivities] = useState(0);
  const [recentActions, setRecentActions] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [totalQuotes, setTotalQuotes] = useState(0);
  const [totalMessages, setTotalMessages] = useState(0);
  const [statusCounts, setStatusCounts] = useState({ pending: 0, in_progress: 0, completed: 0 });
  const [unprocessedCount, setUnprocessedCount] = useState(0);
  const [unprocessedList, setUnprocessedList] = useState([]);
  const [feedbackCounts, setFeedbackCounts] = useState([0, 0, 0, 0, 0]); // index 0 => 1 star
  const [avgRating, setAvgRating] = useState(0);
  const [ratingTrend, setRatingTrend] = useState([]); // last 7 days averages
  const [recentUsers, setRecentUsers] = useState([]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (!user) return router.push("/login");
      try {
        const db = getFirestore();
        const userDoc = await getDoc(firestoreDoc(db, "users", user.uid));
        if (!userDoc.exists() || userDoc.data().role !== "admin") {
          return router.push("/dashboard");
        }
        setUsername(user.displayName || user.email || "Admin");
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    });

    return () => unsub();
  }, [router]);

  const statusLabels = {
    pending: "รอดำเนินการ",
    quoted: "ส่งใบเสนอราคาแล้ว",
    approved: "อนุมัติแล้ว",
    rejected: "ปฏิเสธ",
    in_progress: "กำลังซ่อม",
    completed: "เสร็จสิ้น",
    cancelled: "ยกเลิก",
  };

  const getStatusLabel = (s) => {
    if (!s) return "ไม่ระบุสถานะ";
    return statusLabels[s] || s;
  };

  useEffect(() => {
    const db = firestoreDb || getFirestore();

    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        setTotalUsers(snap.size);
        const map = {};
        const arr = [];
        snap.forEach((s) => {
          const data = s.data();
          const createdAt = data?.createdAt?.toDate ? data.createdAt.toDate() : data?.createdAt || null;
          map[s.id] = { id: s.id, ...data, createdAt };
          arr.push({ id: s.id, ...data, createdAt });
        });
        arr.sort((a, b) => (b.createdAt?.getTime ? b.createdAt.getTime() : 0) - (a.createdAt?.getTime ? a.createdAt.getTime() : 0));
        setUserMap(map);
        setRecentUsers(arr.slice(0, 5));
      },
      (err) => console.error(err)
    );

    const unsubRequests = onSnapshot(
      collection(db, "repairRequests"),
      (snap) => {
        const all = [];
        let todayCount = 0;
        const counts = { pending: 0, in_progress: 0, completed: 0 };
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

        snap.forEach((s) => {
          const data = s.data();
          const createdAt = data?.createdAt?.toDate ? data.createdAt.toDate() : data?.createdAt || null;
          all.push({ id: s.id, ...data, createdAt });
          const st = data?.status || "pending";
          if (counts[st] !== undefined) counts[st] += 1;
          if (createdAt && createdAt.getTime() >= startOfDay) todayCount += 1;
        });

        all.sort((a, b) => (b.createdAt?.getTime ? b.createdAt.getTime() : 0) - (a.createdAt?.getTime ? a.createdAt.getTime() : 0));
        setTotalRequests(all.length);
        setTodayActivities(todayCount);
        setStatusCounts(counts);
        setRecentActions(all.slice(0, 8));
      },
      (err) => console.error(err)
    );

    const unsubQuotes = onSnapshot(collection(db, "repairQuotes"), (snap) => setTotalQuotes(snap.size), (e) => console.error(e));
    const unsubMessages = onSnapshot(collection(db, "repairMessages"), (snap) => setTotalMessages(snap.size), (e) => console.error(e));

    // feedbacks: compute counts per rating, average, and 7-day trend
    const unsubFeedbacks = onSnapshot(
      collection(db, "feedbacks"),
      (snap) => {
        const counts = [0, 0, 0, 0, 0];
        let total = 0;
        let sum = 0;
        const byDay = {}; // yyyy-mm-dd -> {sum, count}
        const now = new Date();
        const dayMillis = 24 * 60 * 60 * 1000;
        snap.forEach((s) => {
          const data = s.data();
          const r = Number(data.rating) || 0;
          if (r >= 1 && r <= 5) {
            counts[r - 1] += 1;
            total += 1;
            sum += r;
          }
          const created = data?.createdAt?.toDate ? data.createdAt.toDate() : data?.createdAt ? new Date(data.createdAt) : null;
          if (created) {
            const key = created.getFullYear() + '-' + String(created.getMonth() + 1).padStart(2, '0') + '-' + String(created.getDate()).padStart(2, '0');
            if (!byDay[key]) byDay[key] = { sum: 0, count: 0 };
            byDay[key].sum += r;
            byDay[key].count += 1;
          }
        });

        setFeedbackCounts(counts);
        setAvgRating(total ? +(sum / total).toFixed(2) : 0);

        // build last 7 days trend (labels oldest->newest)
        const trend = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now.getTime() - i * dayMillis);
          const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          const entry = byDay[key];
          trend.push(entry && entry.count ? +(entry.sum / entry.count).toFixed(2) : 0);
        }
        setRatingTrend(trend);
      },
      (e) => console.error('feedbacks snapshot', e)
    );

    return () => {
      unsubUsers();
      unsubRequests();
      unsubQuotes();
      unsubMessages();
      unsubFeedbacks && unsubFeedbacks();
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />
        <main className="flex-1 p-4 overflow-auto">
          <div className="space-y-6">
            <section className="bg-white rounded-2xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-bold">Technician Dashboard</h1>
                <div className="text-sm bg-blue-100 text-blue-800 px-3 py-1 rounded">Technician</div>
              </div>
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl p-6 text-white mb-6">
                <div className="text-xl">ยินดีต้อนรับ, {username}</div>
                <div className="opacity-80 mt-1">คุณคือ Technician ของระบบนี้</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card title="คำขอที่ยังไม่ได้ทำ" value={unprocessedCount} color="red" />
                <Card title="คำขอทั้งหมด" value={totalRequests} color="blue" />
                <Card title="กิจกรรมวันนี้" value={todayActivities} color="purple" />
                <Card title="รอดำเนินการ" value={statusCounts.pending} color="yellow" />
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-lg font-semibold mb-4">การดำเนินการล่าสุด</h2>
                <div className="space-y-3">
                  {recentActions.length === 0 ? (
                    <div className="text-sm text-gray-500">ไม่มีการดำเนินการล่าสุด</div>
                  ) : (
                    recentActions.map((it, i) => {
                      const user = userMap[it.userId];
                      const name = user?.displayName || user?.email || it.userId || "ผู้ใช้งานไม่ทราบ";
                      const time = it.createdAt ? new Date(it.createdAt).toLocaleString("th-TH") : "เวลาไม่ระบุ";
                      return (
                        <div key={it.id} className="flex items-center p-3 border border-gray-100 rounded-lg">
                          <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mr-3">{i + 1}</div>
                          <div className="flex-1">
                            <div className="font-medium">{it.deviceType || it.title || ('คำขอ #' + (it.queueNumber || it.id))}</div>
                            <div className="text-sm text-gray-500">ผู้ใช้งาน: {name} • {time}</div>
                          </div>
                          <div className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded">{getStatusLabel(it.status)}</div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-lg font-semibold mb-4">สรุปด่วน</h2>
                <div className="grid grid-cols-2 gap-4">
                  <Small stat="กำลังซ่อม" value={statusCounts.in_progress} />
                  <Small stat="เสร็จสิ้น" value={statusCounts.completed} />
                  <Small stat="ใบเสนอราคา" value={totalQuotes} />
                  <Small stat="ข้อความ" value={totalMessages} />
                </div>
                <div className="mt-6">
                  <h3 className="text-sm font-semibold mb-2">สรุปการประเมิน</h3>
                  <div className="flex items-center space-x-4">
                    <div className="text-3xl font-bold">{avgRating || 0}</div>
                    <div className="text-sm text-gray-500">คะแนนเฉลี่ยจากการประเมินทั้งหมด</div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3 border rounded">
                      <div className="text-sm text-gray-500 mb-2">การกระจายคะแนน</div>
                      <RatingBarChart counts={feedbackCounts} />
                    </div>
                    <div className="p-3 border rounded">
                      <div className="text-sm text-gray-500 mb-2">แนวโน้ม 7 วัน (คะแนนเฉลี่ย)</div>
                      <TrendSparkline points={ratingTrend} />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-6">
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-lg font-semibold mb-4">คำขอที่ยังไม่ได้ทำ (ล่าสุด)</h2>
                <div className="space-y-3">
                  {unprocessedList.length === 0 ? (
                    <div className="text-sm text-gray-500">ไม่มีคำขอที่ยังไม่ได้ทำ</div>
                  ) : (
                    unprocessedList.map((r, i) => {
                      const user = userMap[r.userId];
                      const name = user?.displayName || user?.email || r.userId || 'ผู้ใช้งานไม่ทราบ';
                      const time = r.createdAt ? new Date(r.createdAt).toLocaleString('th-TH') : 'เวลาไม่ระบุ';
                      return (
                        <div key={r.id} className="flex items-center p-3 border border-gray-100 rounded-lg">
                          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center mr-3">{i + 1}</div>
                          <div className="flex-1">
                            <div className="font-medium">{r.deviceType || r.title || ('คำขอ #' + (r.queueNumber || r.id))}</div>
                            <div className="text-sm text-gray-500">ผู้ใช้งาน: {name} • {time}</div>
                          </div>
                          <div className="text-xs px-2 py-1 bg-yellow-100 text-yellow-800 rounded">{getStatusLabel(r.status)}</div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

function Card({ title, value, color = 'blue' }) {
  const colorMap = {
    blue: 'bg-blue-50 border-blue-100 text-blue-800',
    green: 'bg-green-50 border-green-100 text-green-800',
    purple: 'bg-purple-50 border-purple-100 text-purple-800',
    yellow: 'bg-yellow-50 border-yellow-100 text-yellow-800',
  };
  return (
    <div className={`p-4 rounded-xl border shadow-sm ${colorMap[color] || colorMap.blue}`}>
      <div className="text-sm text-gray-500">{title}</div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
    </div>
  );
}

function Small({ stat, value }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50 border border-gray-100">
      <div className="text-sm text-gray-500">{stat}</div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}

function RatingBarChart({ counts }) {
  // counts: [c1, c2, c3, c4, c5]
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="space-y-2">
      {[5, 4, 3, 2, 1].map((star, idx) => {
        const c = counts[star - 1] || 0;
        const pct = Math.round((c / total) * 100);
        return (
          <div key={star} className="flex items-center space-x-3">
            <div className="text-xs w-8">{star}★</div>
            <div className="flex-1 bg-gray-100 rounded h-3 overflow-hidden">
              <div className="h-3 bg-blue-500" style={{ width: `${pct}%` }} />
            </div>
            <div className="w-10 text-right text-xs">{c}</div>
          </div>
        );
      })}
    </div>
  );
}

function TrendSparkline({ points = [] }) {
  // points: array of numbers (7 values)
  const width = 200;
  const height = 48;
  const max = Math.max(...points, 5);
  const min = Math.min(...points, 0);
  const range = max - min || 1;
  const stepX = width / (points.length - 1 || 1);
  const path = points.map((p, i) => {
    const x = i * stepX;
    const y = height - ((p - min) / range) * height;
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient id="g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#60A5FA" stopOpacity="0" />
        </linearGradient>
      </defs>
      {points.length > 0 && (
        <>
          <path d={`${path} L ${width} ${height} L 0 ${height} Z`} fill="url(#g)" stroke="none" />
          <path d={path} fill="none" stroke="#2563EB" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
