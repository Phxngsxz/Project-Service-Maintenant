"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { auth } from '../firebaseConfig';
import { signInWithEmailAndPassword, updatePassword } from 'firebase/auth';

export default function ResetPassword() {
    const router = useRouter();
    const [step, setStep] = useState(1); // 1=email, 2=OTP, 3=new password
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [sendingOtp, setSendingOtp] = useState(false);
    const [verifyingOtp, setVerifyingOtp] = useState(false);
    const [error, setError] = useState('');
    const [otpTimer, setOtpTimer] = useState(0);
    const [canResend, setCanResend] = useState(false);
    const [passwordStrength, setPasswordStrength] = useState(0);
    const [tempPassword, setTempPassword] = useState('');

    // Timer countdown
    useEffect(() => {
        if (otpTimer > 0) {
            const timer = setTimeout(() => setOtpTimer(otpTimer - 1), 1000);
            return () => clearTimeout(timer);
        } else if (otpTimer === 0 && step === 2) {
            setCanResend(true);
        }
    }, [otpTimer, step]);

    // Password strength
    useEffect(() => {
        if (!newPassword) {
            setPasswordStrength(0);
            return;
        }
        let strength = 0;
        if (newPassword.length >= 8) strength += 25;
        if (/\d/.test(newPassword)) strength += 25;
        if (/[!@#$%^&*(),.?":{}|<>]/.test(newPassword)) strength += 25;
        if (/[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword)) strength += 25;
        setPasswordStrength(strength);
    }, [newPassword]);

    // Send OTP
    const handleSendOtp = async (e) => {
        e.preventDefault();
        setError('');
        setSendingOtp(true);

        try {
            const response = await fetch('/api/send-otp-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error);

            setStep(2);
            setOtpTimer(300);
            setCanResend(false);

            Swal.fire({
                icon: 'success',
                title: 'ส่ง OTP สำเร็จ!',
                text: `รหัส OTP ได้ถูกส่งไปที่ ${email}`,
                timer: 2000,
                showConfirmButton: false,
            });
        } catch (error) {
            setError(error.message);
        } finally {
            setSendingOtp(false);
        }
    };

    // Resend OTP
    const handleResendOtp = async () => {
        setCanResend(false);
        await handleSendOtp({ preventDefault: () => { } });
    };

    // Handle OTP input
    const handleOtpChange = (index, value) => {
        if (!/^\d*$/.test(value)) return;
        const newOtp = [...otp];
        newOtp[index] = value.slice(-1);
        setOtp(newOtp);
        if (value && index < 5) {
            document.getElementById(`otp-${index + 1}`)?.focus();
        }
    };

    // Handle OTP paste
    const handleOtpPaste = (e) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 6);
        if (!/^\d+$/.test(pastedData)) return;
        const newOtp = pastedData.split('').concat(Array(6).fill('')).slice(0, 6);
        setOtp(newOtp);
    };

    // Verify OTP
    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError('');

        const otpCode = otp.join('');
        if (otpCode.length !== 6) {
            setError('กรุณากรอกรหัส OTP 6 หลักให้ครบถ้วน');
            return;
        }

        setVerifyingOtp(true);

        try {
            const response = await fetch('/api/verify-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, otp: otpCode }),
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error);

            setStep(3);
            Swal.fire({
                icon: 'success',
                title: 'ยืนยัน OTP สำเร็จ!',
                text: 'กรุณาตั้งรหัสผ่านใหม่',
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (error) {
            setError(error.message);
            setOtp(['', '', '', '', '', '']);
            document.getElementById('otp-0')?.focus();
        } finally {
            setVerifyingOtp(false);
        }
    };

    // Reset password
    const handleResetPassword = async (e) => {
        e.preventDefault();
        setError('');

        if (newPassword !== confirmPassword) {
            setError('รหัสผ่านไม่ตรงกัน');
            return;
        }

        if (newPassword.length < 6) {
            setError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
            return;
        }

        setLoading(true);

        try {
            // Generate temporary password for authentication
            const tempPass = Math.random().toString(36).slice(-12) + 'Aa1!';

            // Try to sign in with a temporary approach
            // Note: This requires the user to know their current password
            // For true password reset without current password, we need Firebase Admin SDK

            Swal.fire({
                icon: 'info',
                title: 'ต้องการรหัสผ่านเดิม',
                text: 'เพื่อความปลอดภัย กรุณากรอกรหัสผ่านเดิมของคุณ',
                input: 'password',
                inputPlaceholder: 'รหัสผ่านเดิม',
                showCancelButton: true,
                confirmButtonText: 'ยืนยัน',
                cancelButtonText: 'ยกเลิก',
            }).then(async (result) => {
                if (result.isConfirmed && result.value) {
                    try {
                        // Sign in with old password
                        const userCredential = await signInWithEmailAndPassword(auth, email, result.value);

                        // Update to new password
                        await updatePassword(userCredential.user, newPassword);

                        Swal.fire({
                            icon: 'success',
                            title: 'เปลี่ยนรหัสผ่านสำเร็จ!',
                            text: 'คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้แล้ว',
                            timer: 2000,
                            showConfirmButton: false,
                        });

                        router.push('/login');
                    } catch (error) {
                        console.error(error);
                        let errorMessage = 'ไม่สามารถเปลี่ยนรหัสผ่านได้';
                        if (error.code === 'auth/wrong-password') {
                            errorMessage = 'รหัสผ่านเดิมไม่ถูกต้อง';
                        }
                        Swal.fire({
                            icon: 'error',
                            title: 'เกิดข้อผิดพลาด',
                            text: errorMessage,
                        });
                    }
                }
            });

        } catch (error) {
            console.error(error);
            Swal.fire({
                icon: 'error',
                title: 'เกิดข้อผิดพลาด',
                text: 'ไม่สามารถเปลี่ยนรหัสผ่านได้',
            });
        } finally {
            setLoading(false);
        }
    };

    const getStrengthColor = () => {
        if (passwordStrength <= 25) return 'bg-red-500';
        if (passwordStrength <= 50) return 'bg-yellow-500';
        if (passwordStrength <= 75) return 'bg-blue-500';
        return 'bg-green-500';
    };

    const getStrengthText = () => {
        if (!newPassword) return '';
        if (passwordStrength <= 25) return 'อ่อนแอ';
        if (passwordStrength <= 50) return 'พอใช้';
        if (passwordStrength <= 75) return 'ดี';
        return 'แข็งแรงมาก';
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-700">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-700 opacity-90"></div>
                <div className="absolute inset-0 opacity-5">
                    <div className="grid grid-cols-12 gap-4 w-full h-full p-8">
                        {Array(48).fill().map((_, i) => (
                            <div key={i} className="bg-white rounded-lg transform rotate-3"></div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="m-4 max-w-md w-full p-8 bg-white bg-opacity-90 backdrop-blur-sm rounded-xl shadow-2xl z-10 border border-white border-opacity-20">
                <div className="text-center mb-6">
                    <h1 className="text-3xl font-bold text-gray-800">รีเซ็ตรหัสผ่าน</h1>
                    <p className="text-gray-600 mt-2">ตั้งรหัสผ่านใหม่ของคุณ</p>
                </div>

                {/* Step Indicator */}
                <div className="flex items-center justify-between mb-6">
                    {[1, 2, 3].map((s) => (
                        <div key={s} className="flex items-center flex-1">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${step >= s ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-400'
                                }`}>
                                {step > s ? '✓' : s}
                            </div>
                            {s < 3 && (
                                <div className={`flex-1 h-0.5 mx-2 transition-all ${step > s ? 'bg-blue-600' : 'bg-gray-200'
                                    }`} />
                            )}
                        </div>
                    ))}
                </div>

                <div className="text-center mb-4">
                    <p className="text-sm font-medium text-gray-700">
                        {step === 1 && 'ขั้นตอนที่ 1: กรอกอีเมล'}
                        {step === 2 && 'ขั้นตอนที่ 2: ยืนยัน OTP'}
                        {step === 3 && 'ขั้นตอนที่ 3: ตั้งรหัสผ่านใหม่'}
                    </p>
                </div>

                {error && (
                    <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm border-l-4 border-red-500">
                        {error}
                    </div>
                )}

                {/* Step 1: Email */}
                {step === 1 && (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">อีเมล</label>
                            <input
                                type="email"
                                placeholder="your@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={sendingOtp}
                            className="w-full py-2 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50"
                        >
                            {sendingOtp ? 'กำลังส่ง OTP...' : 'ส่งรหัส OTP'}
                        </button>
                    </form>
                )}

                {/* Step 2: OTP */}
                {step === 2 && (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                        <div className="text-center mb-4">
                            <p className="text-sm text-gray-600 mb-1">ส่งรหัส OTP ไปที่</p>
                            <p className="font-semibold text-gray-800">{email}</p>
                            {otpTimer > 0 && (
                                <div className="mt-2 inline-block bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-sm">
                                    หมดอายุใน {formatTime(otpTimer)}
                                </div>
                            )}
                        </div>

                        <div className="flex justify-center gap-2 mb-4" onPaste={handleOtpPaste}>
                            {otp.map((digit, index) => (
                                <input
                                    key={index}
                                    id={`otp-${index}`}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleOtpChange(index, e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Backspace' && !digit && index > 0) {
                                            document.getElementById(`otp-${index - 1}`)?.focus();
                                        }
                                    }}
                                    className="w-12 h-12 text-center text-xl font-bold border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                                />
                            ))}
                        </div>

                        <button
                            type="submit"
                            disabled={verifyingOtp || otp.join('').length !== 6}
                            className="w-full py-2 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium rounded-lg transition-all duration-200 shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50"
                        >
                            {verifyingOtp ? 'กำลังตรวจสอบ...' : 'ยืนยัน OTP'}
                        </button>

                        {canResend && (
                            <div className="text-center">
                                <button
                                    type="button"
                                    onClick={handleResendOtp}
                                    className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                                >
                                    ส่งรหัส OTP ใหม่อีกครั้ง
                                </button>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => { setStep(1); setOtp(['', '', '', '', '', '']); }}
                            className="w-full text-gray-600 hover:text-gray-800 font-medium text-sm"
                        >
                            ← เปลี่ยนอีเมล
                        </button>
                    </form>
                )}

                {/* Step 3: New Password */}
                {step === 3 && (
                    <form onSubmit={handleResetPassword} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">รหัสผ่านใหม่</label>
                            <input
                                type="password"
                                placeholder="อย่างน้อย 6 ตัวอักษร"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                required
                            />
                            {newPassword && (
                                <div className="mt-2">
                                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div className={`h-1.5 rounded-full ${getStrengthColor()} transition-all`} style={{ width: `${passwordStrength}%` }} />
                                    </div>
                                    <p className="text-xs text-gray-600 flex justify-between mt-1">
                                        <span>ความปลอดภัย:</span>
                                        <span className={`font-semibold ${passwordStrength <= 25 ? 'text-red-500' :
                                                passwordStrength <= 50 ? 'text-yellow-500' :
                                                    passwordStrength <= 75 ? 'text-blue-500' :
                                                        'text-green-500'
                                            }`}>
                                            {getStrengthText()}
                                        </span>
                                    </p>
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">ยืนยันรหัสผ่านใหม่</label>
                            <input
                                type="password"
                                placeholder="ยืนยันรหัสผ่านอีกครั้ง"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className={`w-full px-4 py-2 border ${confirmPassword && newPassword !== confirmPassword
                                        ? 'border-red-500 bg-red-50'
                                        : 'border-gray-300 focus:border-blue-500'
                                    } rounded-lg focus:ring-2 focus:ring-blue-500 transition-colors`}
                                required
                            />
                            {confirmPassword && newPassword !== confirmPassword && (
                                <p className="mt-1 text-sm text-red-500">รหัสผ่านไม่ตรงกัน</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50"
                        >
                            {loading ? 'กำลังเปลี่ยนรหัสผ่าน...' : 'เปลี่ยนรหัสผ่าน'}
                        </button>
                    </form>
                )}

                {/* Footer */}
                <div className="mt-6 text-center text-sm text-gray-600">
                    จำรหัสผ่านได้แล้ว?
                    <Link href="/login" className="font-medium text-blue-600 hover:text-blue-500 ml-1">
                        เข้าสู่ระบบ
                    </Link>
                </div>
            </div>
        </div>
    );
}
