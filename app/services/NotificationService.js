import Swal from "sweetalert2";

/**
 * NotificationService
 * Handles sending notifications to external platforms (LINE, Facebook).
 * 
 * NOTE: Real API calls require backend integration (e.g., Firebase Cloud Functions)
 * and valid Access Tokens/Channel Secrets. This service simulates the behavior
 * for the frontend demo.
 */

export const NotificationService = {
    /**
     * Sends a welcome/login notification via LINE.
     * @param {string} userId - The user's ID.
     * @param {string} displayName - The user's display name.
     */
    sendLineNotification: async (userId, displayName) => {
        console.log(`[LINE] Sending notification to ${displayName} (${userId})`);

        // In a real app, you would call your backend API here:
        // await fetch('/api/notifications/line', { method: 'POST', body: JSON.stringify({ userId, message }) });

        // Simulation
        Swal.fire({
            position: 'top-end',
            icon: 'success',
            title: 'LINE Notification Sent',
            text: `ยินดีต้อนรับ ${displayName}! (Simulated LINE Message)`,
            showConfirmButton: false,
            timer: 2000,
            toast: true
        });
    },

    /**
     * Sends a welcome/login notification via Facebook.
     * @param {string} userId - The user's ID.
     * @param {string} displayName - The user's display name.
     */
    sendFacebookNotification: async (userId, displayName) => {
        console.log(`[Facebook] Sending notification to ${displayName} (${userId})`);

        // In a real app, you would call your backend API here.
        // Note: Facebook Messenger API has strict policies on initiating conversations.

        // Simulation
        Swal.fire({
            position: 'top-end',
            icon: 'info',
            title: 'Facebook Notification Sent',
            text: `ยินดีต้อนรับ ${displayName}! (Simulated FB Message)`,
            showConfirmButton: false,
            timer: 2000,
            toast: true
        });
    }
};
