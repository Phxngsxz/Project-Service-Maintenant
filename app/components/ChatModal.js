"use client";

import { useState, useEffect, useRef } from "react";
import { Send, X, User, Wrench, Clock, Image as ImageIcon, Paperclip, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export default function ChatModal({
  isOpen,
  onClose,
  repair,
  currentUser,
  messages = [],
  onSendMessage,
  isSending = false,
  userType = "customer" // "customer" or "technician"
}) {
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  // Focus textarea when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen || !repair) return null;

  const handleSend = () => {
    if (!newMessage.trim() || isSending) return;
    onSendMessage(newMessage);
    setNewMessage("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Helper to format time
  const formatTime = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Helper to format date header
  const formatDateHeader = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleDateString("th-TH", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  };

  // Group messages by date
  const groupedMessages = messages.reduce((groups, msg) => {
    const date = msg.createdAt ? new Date(msg.createdAt).toDateString() : new Date().toDateString();
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(msg);
    return groups;
  }, {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative w-full max-w-4xl h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-white z-10">
          <div className="flex items-center gap-4">
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center",
              userType === "customer" ? "bg-blue-100 text-blue-600" : "bg-orange-100 text-orange-600"
            )}>
              {userType === "customer" ? <Wrench className="w-6 h-6" /> : <User className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                {userType === "customer" ? "ช่างเทคนิค" : repair.userName || "ลูกค้า"}
                <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border">
                  #{repair.queueNumber || repair.id?.slice(0, 6).toUpperCase()}
                </span>
              </h2>
              <p className="text-sm text-gray-500 flex items-center gap-2">
                <span className="truncate max-w-[200px]">{repair.deviceType} {repair.model}</span>
                <span className="w-1 h-1 rounded-full bg-gray-300" />
                <span className={cn(
                  "text-xs font-medium",
                  repair.status === 'completed' ? "text-green-600" : "text-blue-600"
                )}>
                  {repair.status === 'pending' && 'รอดำเนินการ'}
                  {repair.status === 'quoted' && 'รออนุมัติราคา'}
                  {repair.status === 'approved' && 'อนุมัติแล้ว'}
                  {repair.status === 'in_progress' && 'กำลังซ่อม'}
                  {repair.status === 'completed' && 'เสร็จสิ้น'}
                  {repair.status === 'cancelled' && 'ยกเลิก'}
                  {repair.status === 'rejected' && 'ปฏิเสธ'}
                </span>
              </p>
            </div>
          </div>
          
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-gray-100">
            <X className="w-5 h-5 text-gray-500" />
          </Button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto bg-gray-50/50 p-4 sm:p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
              <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Clock className="w-10 h-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">ยังไม่มีข้อความ</h3>
              <p className="text-gray-500 max-w-xs mx-auto mt-1">
                เริ่มต้นการสนทนาเพื่อสอบถามข้อมูลหรือติดตามสถานะการซ่อม
              </p>
            </div>
          ) : (
            Object.entries(groupedMessages).map(([date, msgs]) => (
              <div key={date} className="space-y-6">
                <div className="flex justify-center sticky top-0 z-0">
                  <span className="bg-gray-200/80 backdrop-blur-sm text-gray-600 text-xs font-medium px-3 py-1 rounded-full shadow-sm">
                    {formatDateHeader(date)}
                  </span>
                </div>
                
                <div className="space-y-2">
                  {msgs.map((msg) => {
                    // Determine if this message is from the current user
                    const isMe = (userType === "customer" && msg.senderType === "customer") || 
                                 (userType === "technician" && msg.senderType === "technician");
                    
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex w-full",
                          isMe ? "justify-end" : "justify-start"
                        )}
                      >
                        <div className={cn(
                          "flex max-w-[80%] sm:max-w-[70%] gap-2",
                          isMe ? "flex-row-reverse" : "flex-row"
                        )}>
                          {/* Avatar */}
                          <Avatar className="w-8 h-8 mt-1 border-2 border-white shadow-sm">
                            <AvatarFallback className={cn(
                              "text-[10px]",
                              isMe 
                                ? (userType === "customer" ? "bg-blue-100 text-blue-700" : "bg-orange-100 text-orange-700")
                                : (userType === "customer" ? "bg-orange-100 text-orange-700" : "bg-blue-100 text-blue-700")
                            )}>
                              {msg.senderName ? msg.senderName[0].toUpperCase() : "?"}
                            </AvatarFallback>
                          </Avatar>

                          {/* Message Bubble */}
                          <div className={cn(
                            "group relative px-4 py-2 rounded-2xl shadow-sm text-sm leading-relaxed break-words",
                            isMe 
                              ? "bg-blue-600 text-white rounded-tr-none" 
                              : "bg-white text-gray-800 border border-gray-100 rounded-tl-none"
                          )}>
                            {msg.messageType === 'rejection' && (
                              <div className="flex items-center gap-2 mb-2 pb-2 border-b border-white/20">
                                <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                                <span className="font-bold text-xs uppercase tracking-wider opacity-90">แจ้งเตือนการปฏิเสธ</span>
                              </div>
                            )}
                            
                            <p className="whitespace-pre-wrap">{msg.message}</p>
                            
                            <div className={cn(
                              "flex items-center justify-end gap-1 mt-1 text-[10px]",
                              isMe ? "text-blue-100" : "text-gray-400"
                            )}>
                              <span>{formatTime(msg.createdAt)}</span>
                              {isMe && (
                                <span className="opacity-70">
                                  {msg.isRead ? <CheckCheck className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t">
          <div className="flex items-end gap-2 max-w-4xl mx-auto">
            {/* Optional: Attachment button (visual only for now) */}
            <Button variant="ghost" size="icon" className="text-gray-400 hover:text-gray-600 rounded-full shrink-0 mb-1">
              <Paperclip className="w-5 h-5" />
            </Button>
            
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="พิมพ์ข้อความ..."
                className="w-full min-h-[44px] max-h-32 py-2.5 px-4 bg-gray-100 border-0 rounded-2xl focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all resize-none text-sm scrollbar-hide"
                rows={1}
                style={{ height: 'auto', minHeight: '44px' }}
                onInput={(e) => {
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 128) + 'px';
                }}
              />
            </div>

            <Button 
              onClick={handleSend} 
              disabled={!newMessage.trim() || isSending}
              className={cn(
                "rounded-full w-11 h-11 shrink-0 mb-1 transition-all duration-200",
                newMessage.trim() ? "bg-blue-600 hover:bg-blue-700 shadow-md hover:shadow-lg scale-100" : "bg-gray-200 text-gray-400 scale-95"
              )}
              size="icon"
            >
              {isSending ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Send className="w-5 h-5 ml-0.5" />
              )}
            </Button>
          </div>
          <div className="text-center mt-2">
            <span className="text-[10px] text-gray-400">กด Enter เพื่อส่ง, Shift + Enter เพื่อขึ้นบรรทัดใหม่</span>
          </div>
        </div>
      </div>
    </div>
  );
}
