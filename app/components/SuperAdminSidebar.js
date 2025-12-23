"use client"

import { auth } from "../firebaseConfig"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { doc, getDoc, getFirestore, onSnapshot } from "firebase/firestore"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
    Home,
    Users,
    FileText,
    BarChart3,
    Shield,
    Settings,
    LogOut,
    User,
    PanelLeftClose,
    PanelLeft
} from "lucide-react"
import ServiceLogo from "./service-logo"
import EditProfileModal from "./EditProfileModal"

export default function SuperAdminSidebar() {
    const router = useRouter()
    const [user, setUser] = useState(null)
    const [userProfile, setUserProfile] = useState(null)
    const [isLoading, setIsLoading] = useState(true)
    const [displayedText, setDisplayedText] = useState("")
    const [isCollapsed, setIsCollapsed] = useState(false)
    const [showEditProfile, setShowEditProfile] = useState(false)
    const fullText = "SuperAdmin Panel"

    useEffect(() => {
        if (isLoading) {
            let currentIndex = 0
            const typewriterInterval = setInterval(() => {
                if (currentIndex <= fullText.length) {
                    setDisplayedText(fullText.slice(0, currentIndex))
                    currentIndex++
                } else {
                    clearInterval(typewriterInterval)
                }
            }, 100)

            return () => clearInterval(typewriterInterval)
        } else {
            setDisplayedText(fullText)
        }
    }, [isLoading])

    useEffect(() => {
        const loadingTimer = setTimeout(() => {
            setIsLoading(false)
        }, 2000)

        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                setUser(user)

                const db = getFirestore()

                const unsubscribeSnapshot = onSnapshot(
                    doc(db, "users", user.uid),
                    (userDoc) => {
                        if (userDoc.exists()) {
                            setUserProfile(userDoc.data())
                        }
                    },
                    (error) => {
                        console.error("Error listening to user profile:", error)
                    }
                )

                return () => unsubscribeSnapshot()
            } else {
                setUser(null)
                router.push("/login")
            }
        })

        return () => {
            unsubscribe()
            clearTimeout(loadingTimer)
        }
    }, [router])

    const handleLogout = async () => {
        try {
            await auth.signOut()
            router.push("/login")
        } catch (error) {
            console.error("Logout error:", error)
        }
    }

    const openEditProfile = () => {
        setShowEditProfile(true)
    }

    const getAvatarUrl = () => {
        if (userProfile?.photoURL && userProfile.photoURL.trim() !== "") {
            return userProfile.photoURL
        }
        return null
    }

    const menuItems = [
        {
            href: "/superadmin",
            label: "หน้าหลัก",
            icon: Home,
        },
        {
            href: "/superadmin/users",
            label: "จัดการผู้ใช้",
            icon: Users,
        },
        {
            href: "/superadmin/reports",
            label: "รายงานประจำเดือน",
            icon: FileText,
        },
        {
            href: "/superadmin/analytics",
            label: "วิเคราะห์ข้อมูล",
            icon: BarChart3,
        },
    ]

    return (
        <div
            className={cn(
                "bg-gradient-to-b from-gray-900 to-gray-800 border-r border-gray-700 h-screen flex flex-col shadow-2xl",
                "transition-all duration-500 ease-out",
                isCollapsed ? "w-20" : "w-72",
            )}
        >
            <div className="border-b border-gray-700 bg-gradient-to-b from-gray-800 to-gray-900">
                <div className={cn("px-6 py-6 transition-all duration-400 ease-out", isCollapsed && "px-4 py-4")}>
                    {isCollapsed ? (
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-red-600 rounded-lg flex items-center justify-center shadow-lg">
                                <Shield className="w-7 h-7 text-white" />
                            </div>
                            <Button
                                onClick={() => setIsCollapsed(!isCollapsed)}
                                variant="ghost"
                                size="sm"
                                className={cn(
                                    "h-8 w-8 p-0 rounded-lg transition-all duration-300 ease-out",
                                    "hover:bg-gray-700 hover:scale-105",
                                    "border border-gray-600 hover:border-gray-500",
                                    "shadow-sm hover:shadow-md",
                                )}
                                title="ขยาย Sidebar"
                            >
                                <PanelLeft className="h-4 w-4 text-gray-300 transition-all duration-300 ease-out" />
                            </Button>
                        </div>
                    ) : (
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-4 flex-1 min-w-0">
                                <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-red-600 rounded-lg flex items-center justify-center shadow-lg flex-shrink-0">
                                    <Shield className="w-7 h-7 text-white" />
                                </div>
                                <h2
                                    className={cn(
                                        "text-lg font-bold leading-tight tracking-wide text-white",
                                        "transition-all duration-600 ease-out transform",
                                        !isCollapsed ? "opacity-100 translate-x-0" : "opacity-0 translate-x-4",
                                    )}
                                >
                                    {displayedText}
                                    {isLoading && <span className="animate-pulse text-red-400 ml-1">|</span>}
                                </h2>
                            </div>
                            <Button
                                onClick={() => setIsCollapsed(!isCollapsed)}
                                variant="ghost"
                                size="sm"
                                className={cn(
                                    "h-9 w-9 p-0 rounded-lg ml-3 flex-shrink-0",
                                    "transition-all duration-300 ease-out",
                                    "hover:bg-gray-700 hover:scale-105",
                                    "border border-gray-600 hover:border-gray-500",
                                    "shadow-sm hover:shadow-md",
                                )}
                                title="ย่อ Sidebar"
                            >
                                <PanelLeftClose className="h-4 w-4 text-gray-300 transition-all duration-300 ease-out" />
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            <nav className="flex-1 px-4 py-6 overflow-y-auto">
                <div className="space-y-2">
                    {menuItems.map((item, index) => {
                        const Icon = item.icon
                        return (
                            <Link key={item.href} href={item.href}>
                                <Button
                                    variant="ghost"
                                    className={cn(
                                        "w-full h-12 px-4 text-left font-normal rounded-lg",
                                        "hover:bg-gray-700 hover:text-white",
                                        "text-gray-300 hover:text-white",
                                        "transition-all duration-200 group",
                                        isCollapsed ? "justify-center" : "justify-start",
                                    )}
                                >
                                    <Icon
                                        className={cn(
                                            "h-5 w-5 flex-shrink-0 group-hover:scale-110 transition-transform",
                                            !isCollapsed && "mr-4",
                                        )}
                                    />
                                    {!isCollapsed && <span className="text-sm leading-relaxed font-medium">{item.label}</span>}
                                </Button>
                            </Link>
                        )
                    })}
                </div>
            </nav>

            {userProfile && (
                <div className="p-4 border-t border-gray-700 bg-gradient-to-t from-gray-900 to-gray-800">
                    <div className="bg-gray-800/80 backdrop-blur-sm rounded-xl border border-gray-700 p-5 shadow-sm">
                        {isCollapsed ? (
                            <div className="flex flex-col items-center space-y-3">
                                <div onClick={openEditProfile} className="cursor-pointer">
                                    <Avatar key={userProfile?.photoURL} className="h-10 w-10 ring-2 ring-red-500 shadow-sm">
                                        {getAvatarUrl() && (
                                            <AvatarImage
                                                src={getAvatarUrl()}
                                                alt={userProfile.displayName || "Profile"}
                                                key={userProfile?.photoURL}
                                                onError={(e) => { e.target.style.display = "none"; }}
                                            />
                                        )}
                                        <AvatarFallback className="bg-red-600 text-white">
                                            <User className="h-5 w-5" />
                                        </AvatarFallback>
                                    </Avatar>
                                </div>
                                <Button
                                    onClick={handleLogout}
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "h-8 w-8 p-0 rounded-lg",
                                        "text-red-400 hover:bg-red-900/20 hover:text-red-300",
                                        "transition-all duration-200 group",
                                        "border border-red-800/30 hover:border-red-700/50",
                                    )}
                                >
                                    <LogOut className="h-4 w-4 group-hover:scale-110 transition-transform" />
                                </Button>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center space-x-4 mb-4">
                                    <div onClick={openEditProfile} className="cursor-pointer">
                                        <Avatar key={userProfile?.photoURL} className="h-12 w-12 ring-2 ring-red-500 shadow-sm">
                                            {getAvatarUrl() && (
                                                <AvatarImage
                                                    src={getAvatarUrl()}
                                                    alt={userProfile.displayName || "Profile"}
                                                    key={userProfile?.photoURL}
                                                    onError={(e) => { e.target.style.display = "none"; }}
                                                />
                                            )}
                                            <AvatarFallback className="bg-red-600 text-white">
                                                <User className="h-6 w-6" />
                                            </AvatarFallback>
                                        </Avatar>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-2">
                                            <p className="text-sm font-semibold text-white truncate flex items-center gap-2">
                                                <span>{userProfile.displayName}</span>
                                                <button onClick={openEditProfile} title="แก้ไขโปรไฟล์" className="text-xs text-gray-400 hover:text-gray-200 ml-2">
                                                    <i className="fas fa-edit"></i>
                                                </button>
                                            </p>
                                            <Badge variant="destructive" className="text-xs px-2 py-1">
                                                SuperAdmin
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-gray-400 truncate leading-relaxed">{userProfile.email}</p>
                                    </div>
                                </div>

                                <Separator className="bg-gray-700 mb-4" />

                                <Button
                                    onClick={handleLogout}
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "w-full justify-center h-10 px-4 rounded-lg",
                                        "text-red-400 hover:bg-red-900/20 hover:text-red-300",
                                        "transition-all duration-200 group font-medium",
                                        "border border-red-800/30 hover:border-red-700/50",
                                    )}
                                >
                                    <LogOut className="mr-3 h-4 w-4 group-hover:scale-110 transition-transform" />
                                    <span className="text-sm">ออกจากระบบ</span>
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            )}

            <EditProfileModal
                isOpen={showEditProfile}
                onClose={() => setShowEditProfile(false)}
                user={user}
            />
        </div>
    )
}
