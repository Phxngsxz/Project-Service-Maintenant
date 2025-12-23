"use client";

import { useState } from "react";
import {
  auth,
  provider,
  facebookProvider,
  lineProvider,
} from "../firebaseConfig";
import { signInWithPopup, signInWithEmailAndPassword, fetchSignInMethodsForEmail, linkWithCredential, sendPasswordResetEmail } from "firebase/auth";
import { useRouter } from "next/navigation";
import { doc, setDoc, getDoc, getFirestore } from "firebase/firestore";
import Swal from "sweetalert2";
import { NotificationService } from "../services/NotificationService";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // ล็อกอินด้วย Google

  // Unified popup sign-in handler to manage linking when account exists with different credential
  const handlePopupSignIn = async (authProvider, providerName) => {
    try {
      const result = await signInWithPopup(auth, authProvider);
      const user = result.user;

      const db = getFirestore();
      const userDoc = await getDoc(doc(db, "users", user.uid));

      if (!userDoc.exists()) {
        await setDoc(doc(db, "users", user.uid), {
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          role: "user",
          provider: providerName,
          createdAt: new Date().toISOString(),
        });
      }

      // Send Notification based on provider
      if (providerName === 'Line') {
        NotificationService.sendLineNotification(user.uid, user.displayName || 'User');
      } else if (providerName === 'Facebook') {
        NotificationService.sendFacebookNotification(user.uid, user.displayName || 'User');
      }

      Swal.fire({
        icon: "success",
        title: "ล็อกอินสำเร็จ!",
        text: `คุณได้ล็อกอินด้วย ${providerName} แล้ว`,
        showConfirmButton: false,
        timer: 1500,
      });

      router.push("/dashboard");
    } catch (error) {
      // Handle account-exists-with-different-credential
      console.error('Social sign-in error', error)
      if (error.code === 'auth/account-exists-with-different-credential' || error.code === 'auth/credential-already-in-use') {
        const email = error.customData?.email || error.email;
        const pendingCred = error.credential;

        try {
          // Note: fetchSignInMethodsForEmail is legacy in some Firebase versions but still works in v9 compat or specific configs.
          // If it fails or returns empty, we might need to ask the user manually.
          const methods = await fetchSignInMethodsForEmail(auth, email);
          const primary = methods[0];
          const providerLabel = primary === 'password' ? 'อีเมล/รหัสผ่าน' :
            primary === 'google.com' ? 'Google' :
              primary === 'facebook.com' ? 'Facebook' :
                primary === 'oidc.line' ? 'Line' : primary;

          const res = await Swal.fire({
            title: 'มีบัญชีอยู่แล้ว',
            html: `อีเมล <b>${email}</b> เชื่อมต่อกับผู้ให้บริการ <b>${providerLabel}</b> อยู่แล้ว<br/>คุณต้องการล็อกอินด้วยผู้ให้บริการนั้นเพื่อเชื่อมบัญชีกับ ${providerName} หรือไม่?`,
            showCancelButton: true,
            confirmButtonText: `ล็อกอินด้วย ${providerLabel}`,
            cancelButtonText: 'ยกเลิก'
          });

          if (!res.isConfirmed) return;

          // If user chooses to sign in with password
          if (primary === 'password') {
            const { value: passwordValue } = await Swal.fire({
              title: 'ป้อนรหัสผ่านสำหรับอีเมลนี้',
              input: 'password',
              inputPlaceholder: 'รหัสผ่าน',
              showCancelButton: true,
            });
            if (!passwordValue) return;
            const credUser = await signInWithEmailAndPassword(auth, email, passwordValue);
            // link the pending credential
            await linkWithCredential(auth.currentUser, pendingCred);
            Swal.fire({ icon: 'success', title: 'เชื่อมบัญชีเรียบร้อย' });
            router.push('/dashboard');
            return;
          }

          // For OAuth providers, prompt user to sign in with that provider and then link
          let providerToLink;
          if (primary === 'google.com') providerToLink = provider;
          else if (primary === 'facebook.com') providerToLink = facebookProvider;
          else if (primary === 'oidc.line') providerToLink = lineProvider;

          if (providerToLink) {
            const signInResult = await signInWithPopup(auth, providerToLink);
            await linkWithCredential(auth.currentUser, pendingCred);

            // Update user doc if needed to merge info
            const db = getFirestore();
            await setDoc(doc(db, "users", auth.currentUser.uid), {
              provider: "linked", // Mark as linked
              updatedAt: new Date().toISOString()
            }, { merge: true });

            Swal.fire({ icon: 'success', title: 'เชื่อมบัญชีเรียบร้อย' });
            router.push('/dashboard');
            return;
          }

          // If other providers, inform user
          Swal.fire({ icon: 'info', title: 'โปรดล็อกอินด้วยผู้ให้บริการเดิม', text: `ผู้ให้บริการ: ${primary}` });
        } catch (e) {
          console.error('Error resolving existing account', e);
          Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: e.message });
        }
      } else if (error.code === 'auth/popup-closed-by-user') {
        // User closed the popup - this is not an error, just silently return
        console.log('User closed the login popup');
        return;
      } else if (error.code === 'auth/cancelled-popup-request') {
        // Popup was cancelled - silently return
        console.log('Popup request was cancelled');
        return;
      } else {
        // Other errors
        console.error('Login error:', error);
        Swal.fire({
          icon: 'error',
          title: 'ล็อกอินไม่สำเร็จ',
          text: error.message || 'เกิดข้อผิดพลาดในการล็อกอิน กรุณาลองใหม่อีกครั้ง'
        });
      }
    }
  }

  const handleGoogleLogin = async () => handlePopupSignIn(provider, 'Google');

  // ล็อกอินด้วย Facebook
  const handleFacebookLogin = async () => handlePopupSignIn(facebookProvider, 'Facebook');

  // ล็อกอินด้วย Line
  const handleLineLogin = async () => handlePopupSignIn(lineProvider, 'Line');

  // ล็อกอินด้วยอีเมลและรหัสผ่าน
  const handleEmailLogin = async (e) => {
    e.preventDefault();
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      Swal.fire({
        icon: "success",
        title: "ล็อกอินสำเร็จ!",
        text: "คุณได้ล็อกอินเข้าสู่ระบบแล้ว",
        showConfirmButton: false,
        timer: 1500,
      });

      router.push("/dashboard");
    } catch (error) {
      console.error(error);
      Swal.fire({
        icon: "error",
        title: "ล็อกอินไม่สำเร็จ",
        text: error.message,
      });
    }
  };

  // Handle forgot password
  const handleForgotPassword = () => {
    router.push('/reset-password');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 relative overflow-hidden">
      {/* ลวดลายพื้นหลัง */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-full h-full opacity-10">
          <div className="absolute top-10 left-10 w-40 h-40 rounded-full bg-white"></div>
          <div className="absolute top-20 right-20 w-60 h-60 rounded-full bg-white"></div>
          <div className="absolute bottom-10 left-1/4 w-80 h-80 rounded-full bg-white"></div>
          <div className="absolute top-1/3 right-1/3 w-60 h-60 rounded-full bg-white"></div>
        </div>
        <div className="absolute top-0 left-0 w-full h-full opacity-5">
          <div className="grid grid-cols-12 gap-4 w-full h-full p-8">
            {Array(48)
              .fill()
              .map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-lg transform rotate-3"
                ></div>
              ))}
          </div>
        </div>
      </div>

      <div className="m-4 max-w-md w-full p-8 bg-white bg-opacity-90 backdrop-blur-sm rounded-xl shadow-2xl z-10 border border-white border-opacity-20">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">เข้าสู่ระบบ</h1>
          <p className="text-gray-600 mt-2">
            ยินดีต้อนรับกลับมา กรุณาเข้าสู่ระบบ
          </p>
        </div>

        {/* ฟอร์มล็อกอินด้วยอีเมลและรหัสผ่าน */}
        <form onSubmit={handleEmailLogin} className="space-y-4 mb-6">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              อีเมล
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              required
              placeholder="your@email.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              รหัสผ่าน
            </label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              required
              placeholder="••••••••"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <input
                id="remember"
                type="checkbox"
                className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <label
                htmlFor="remember"
                className="ml-2 block text-sm text-gray-700"
              >
                จดจำฉัน
              </label>
            </div>
            <div className="text-sm">
              <button
                type="button"
                onClick={handleForgotPassword}
                className="font-medium text-blue-600 hover:text-blue-500"
              >
                ลืมรหัสผ่าน?
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 shadow-lg transform hover:-translate-y-0.5"
          >
            เข้าสู่ระบบด้วยอีเมล
          </button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">หรือ</span>
          </div>
        </div>

        {/* ปุ่มล็อกอินด้วย Social Media */}
        <div className="space-y-3">
          {/* ปุ่มล็อกอินด้วย Google */}
          <button
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center py-2 px-4 border border-gray-300 rounded-lg bg-white hover:bg-gray-50 text-gray-700 font-medium transition-all duration-200 shadow-md transform hover:-translate-y-0.5"
          >
            <svg className="h-5 w-5 mr-2" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            เข้าสู่ระบบด้วย Google
          </button>

          {/* ปุ่มล็อกอินด้วย Facebook */}
          <button
            onClick={handleFacebookLogin}
            className="w-full flex items-center justify-center py-2 px-4 border border-blue-600 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-all duration-200 shadow-md transform hover:-translate-y-0.5"
          >
            <svg
              className="h-5 w-5 mr-2"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            เข้าสู่ระบบด้วย Facebook
          </button>

          {/* ปุ่มล็อกอินด้วย Line */}
          <button
            onClick={handleLineLogin}
            className="w-full flex items-center justify-center py-2 px-4 border border-green-500 rounded-lg bg-green-500 hover:bg-green-600 text-white font-medium transition-all duration-200 shadow-md transform hover:-translate-y-0.5"
          >
            <svg
              className="h-5 w-5 mr-2"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
            </svg>
            เข้าสู่ระบบด้วย Line
          </button>
        </div>

        <div className="mt-6 text-center text-sm text-gray-600">
          ยังไม่มีบัญชี?
          <a
            href="/register"
            className="font-medium text-blue-600 hover:text-blue-500 ml-1"
          >
            สมัครสมาชิกใหม่
          </a>
        </div>
      </div>
    </div>
  );
}
