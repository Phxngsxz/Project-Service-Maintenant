"use client";

import { useMemo } from "react";
import { X, TrendingUp, TrendingDown, DollarSign, Wrench, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminRepairStats({ isOpen, onClose, repairRequests, repairQuotes }) {
    if (!isOpen) return null;

    // --- Data Processing ---

    // 1. Overview Stats
    const stats = useMemo(() => {
        const total = repairRequests.length;
        const completed = repairRequests.filter(r => r.status === 'completed').length;
        const pending = repairRequests.filter(r => ['pending', 'quoted', 'approved', 'in_progress'].includes(r.status)).length;

        const totalRevenue = repairRequests.reduce((sum, r) => {
            if (r.status === 'completed') {
                const quote = repairQuotes.find(q => q.requestId === r.id);
                return sum + (quote?.price || 0);
            }
            return sum;
        }, 0);

        // Calculate completion rate
        const completionRate = total > 0 ? (completed / total) * 100 : 0;

        return { total, completed, pending, totalRevenue, completionRate };
    }, [repairRequests, repairQuotes]);

    // 2. Monthly Trend (Last 6 Months)
    const monthlyTrend = useMemo(() => {
        const months = [];
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({
                date: d,
                label: d.toLocaleDateString('th-TH', { month: 'short' }),
                count: 0,
                revenue: 0
            });
        }

        repairRequests.forEach(r => {
            const d = r.createdAt || r.updatedAt; // Use createdAt for volume
            if (!d) return;
            const monthIndex = months.findIndex(m =>
                m.date.getMonth() === d.getMonth() && m.date.getFullYear() === d.getFullYear()
            );
            if (monthIndex !== -1) {
                months[monthIndex].count++;
                if (r.status === 'completed') {
                    const quote = repairQuotes.find(q => q.requestId === r.id);
                    months[monthIndex].revenue += (quote?.price || 0);
                }
            }
        });
        return months;
    }, [repairRequests, repairQuotes]);

    // 3. Status Distribution
    const statusDist = useMemo(() => {
        const counts = {
            pending: 0,
            in_progress: 0,
            completed: 0,
            cancelled: 0 // Group rejected/cancelled together or separate
        };

        repairRequests.forEach(r => {
            if (r.status === 'completed') counts.completed++;
            else if (['in_progress', 'approved'].includes(r.status)) counts.in_progress++;
            else if (['pending', 'quoted'].includes(r.status)) counts.pending++;
            else counts.cancelled++;
        });

        return [
            { label: 'เสร็จสิ้น', value: counts.completed, color: '#10B981' }, // emerald-500
            { label: 'กำลังซ่อม', value: counts.in_progress, color: '#3B82F6' }, // blue-500
            { label: 'รอดำเนินการ', value: counts.pending, color: '#F59E0B' }, // amber-500
            { label: 'อื่นๆ', value: counts.cancelled, color: '#9CA3AF' }, // gray-400
        ];
    }, [repairRequests]);

    // 4. Top Devices
    const topDevices = useMemo(() => {
        const counts = {};
        repairRequests.forEach(r => {
            const type = r.deviceType || 'อื่นๆ';
            counts[type] = (counts[type] || 0) + 1;
        });
        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, count]) => ({ name, count }));
    }, [repairRequests]);


    // --- Chart Components ---

    const AreaChart = ({ data, dataKey, color, height = 100 }) => {
        const max = Math.max(...data.map(d => d[dataKey]), 1);
        const points = data.map((d, i) => {
            const x = (i / (data.length - 1)) * 100;
            const y = 100 - (d[dataKey] / max) * 100;
            return `${x},${y}`;
        }).join(' ');

        return (
            <div className="relative w-full" style={{ height: `${height}px` }}>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible">
                    {/* Gradient Defs */}
                    <defs>
                        <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={color} stopOpacity="0.2" />
                            <stop offset="100%" stopColor={color} stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {/* Area */}
                    <path
                        d={`M0,100 ${points.split(' ').map(p => 'L' + p).join(' ')} L100,100 Z`}
                        fill={`url(#grad-${color})`}
                    />
                    {/* Line */}
                    <polyline
                        points={points}
                        fill="none"
                        stroke={color}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    {/* Dots */}
                    {data.map((d, i) => {
                        const x = (i / (data.length - 1)) * 100;
                        const y = 100 - (d[dataKey] / max) * 100;
                        return (
                            <circle key={i} cx={x} cy={y} r="1.5" fill="white" stroke={color} strokeWidth="1" />
                        );
                    })}
                </svg>
                {/* Labels */}
                <div className="absolute bottom-0 w-full flex justify-between text-[10px] text-gray-400 translate-y-4">
                    {data.map((d, i) => (
                        <span key={i}>{d.label}</span>
                    ))}
                </div>
            </div>
        );
    };

    const DonutChart = ({ data, size = 160 }) => {
        const total = data.reduce((sum, d) => sum + d.value, 0);
        let currentAngle = 0;
        const radius = 40;
        const center = 50;

        return (
            <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    {data.map((d, i) => {
                        if (d.value === 0) return null;
                        const sliceAngle = (d.value / total) * 360;
                        const x1 = center + radius * Math.cos(Math.PI * currentAngle / 180);
                        const y1 = center + radius * Math.sin(Math.PI * currentAngle / 180);
                        const x2 = center + radius * Math.cos(Math.PI * (currentAngle + sliceAngle) / 180);
                        const y2 = center + radius * Math.sin(Math.PI * (currentAngle + sliceAngle) / 180);

                        const largeArc = sliceAngle > 180 ? 1 : 0;

                        const pathData = total === d.value
                            ? `M ${center}, ${center - radius} A ${radius} ${radius} 0 1 1 ${center}, ${center + radius} A ${radius} ${radius} 0 1 1 ${center}, ${center - radius}` // Full circle
                            : `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;

                        const el = (
                            <path
                                key={i}
                                d={pathData}
                                fill={d.color}
                                stroke="white"
                                strokeWidth="2"
                            />
                        );
                        currentAngle += sliceAngle;
                        return el;
                    })}
                    <circle cx="50" cy="50" r="25" fill="white" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-bold text-gray-800">{total}</span>
                    <span className="text-xs text-gray-500">รายการ</span>
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            <div className="relative w-full max-w-5xl max-h-[90vh] bg-gray-50 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between px-8 py-6 bg-white border-b">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">Dashboard ภาพรวมการซ่อม</h2>
                        <p className="text-sm text-gray-500 mt-1">สถิติและข้อมูลเชิงลึกสำหรับเจ้าหน้าที่ช่าง</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-gray-100">
                        <X className="w-6 h-6 text-gray-500" />
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 space-y-8">

                    {/* 1. Key Metrics Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard
                            title="รายได้รวม"
                            value={`฿${stats.totalRevenue.toLocaleString()}`}
                            icon={<DollarSign className="w-6 h-6 text-white" />}
                            color="bg-gradient-to-br from-emerald-500 to-teal-600"
                            trend="+12% จากเดือนก่อน"
                        />
                        <StatCard
                            title="งานซ่อมทั้งหมด"
                            value={stats.total}
                            icon={<Wrench className="w-6 h-6 text-white" />}
                            color="bg-gradient-to-br from-blue-500 to-indigo-600"
                        />
                        <StatCard
                            title="ซ่อมเสร็จสิ้น"
                            value={stats.completed}
                            subValue={`${stats.completionRate.toFixed(1)}%`}
                            icon={<CheckCircle className="w-6 h-6 text-white" />}
                            color="bg-gradient-to-br from-purple-500 to-pink-600"
                        />
                        <StatCard
                            title="รอดำเนินการ"
                            value={stats.pending}
                            icon={<Clock className="w-6 h-6 text-white" />}
                            color="bg-gradient-to-br from-orange-400 to-red-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* 2. Monthly Trends (Area Chart) */}
                        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                    <TrendingUp className="w-5 h-5 text-blue-500" />
                                    แนวโน้มรายได้ (6 เดือนล่าสุด)
                                </h3>
                            </div>
                            <div className="h-64 w-full px-2 pb-4">
                                <AreaChart data={monthlyTrend} dataKey="revenue" color="#3B82F6" height={240} />
                            </div>
                        </div>

                        {/* 3. Status Distribution (Donut Chart) */}
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center">
                            <h3 className="text-lg font-bold text-gray-800 mb-6 w-full flex items-center gap-2">
                                <AlertCircle className="w-5 h-5 text-purple-500" />
                                สถานะงานซ่อม
                            </h3>
                            <DonutChart data={statusDist} />
                            <div className="mt-8 w-full space-y-3">
                                {statusDist.map((item, i) => (
                                    <div key={i} className="flex items-center justify-between text-sm">
                                        <div className="flex items-center gap-2">
                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                                            <span className="text-gray-600">{item.label}</span>
                                        </div>
                                        <span className="font-semibold text-gray-900">{item.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* 4. Top Devices & Volume Trend */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Top Devices */}
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                            <h3 className="text-lg font-bold text-gray-800 mb-6">อุปกรณ์ที่ซ่อมบ่อยที่สุด</h3>
                            <div className="space-y-4">
                                {topDevices.map((device, i) => (
                                    <div key={i} className="relative">
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="font-medium text-gray-700">{device.name}</span>
                                            <span className="text-gray-500">{device.count} เครื่อง</span>
                                        </div>
                                        <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                                            <div
                                                className="bg-indigo-500 h-2.5 rounded-full"
                                                style={{ width: `${(device.count / (topDevices[0]?.count || 1)) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Volume Trend */}
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                            <h3 className="text-lg font-bold text-gray-800 mb-6">ปริมาณงานซ่อม (6 เดือนล่าสุด)</h3>
                            <div className="h-48 w-full px-2 pb-4 mt-8">
                                <AreaChart data={monthlyTrend} dataKey="count" color="#10B981" height={180} />
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}

function StatCard({ title, value, subValue, icon, color, trend }) {
    return (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
                    <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
                    {subValue && <p className="text-sm text-gray-400 mt-1">{subValue}</p>}
                    {trend && <p className="text-xs text-emerald-600 font-medium mt-2 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" /> {trend}
                    </p>}
                </div>
                <div className={`p-3 rounded-xl shadow-lg ${color} transform group-hover:scale-110 transition-transform duration-300`}>
                    {icon}
                </div>
            </div>
        </div>
    );
}
