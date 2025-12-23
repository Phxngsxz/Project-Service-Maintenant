import { NextResponse } from 'next/server';

// Use same global storage as send-otp-email
if (!global.otpStorage) {
    global.otpStorage = new Map();
}

export async function POST(request) {
    try {
        const { email, otp } = await request.json();

        if (!email || !otp) {
            return NextResponse.json(
                { error: 'Email and OTP are required' },
                { status: 400 }
            );
        }

        console.log(`[OTP Verify] Checking OTP for ${email}`);
        console.log(`[OTP Verify] Storage has ${global.otpStorage.size} entries`);

        // Get OTP from global storage
        const storedData = global.otpStorage.get(email);

        if (!storedData) {
            console.log(`[OTP Verify] No OTP found for ${email}`);
            return NextResponse.json(
                { error: 'No OTP found for this email. Please request a new OTP.' },
                { status: 404 }
            );
        }

        console.log(`[OTP Verify] Found OTP for ${email}: ${storedData.otp}, expires at ${new Date(storedData.expiresAt).toLocaleTimeString()}`);

        // Check if OTP has expired
        const now = Date.now();
        if (now > storedData.expiresAt) {
            console.log(`[OTP Verify] OTP expired for ${email}`);
            global.otpStorage.delete(email);
            return NextResponse.json(
                { error: 'OTP has expired. Please request a new OTP.' },
                { status: 400 }
            );
        }

        // Verify OTP
        if (storedData.otp !== otp) {
            console.log(`[OTP Verify] Invalid OTP for ${email}. Expected: ${storedData.otp}, Got: ${otp}`);
            return NextResponse.json(
                { error: 'Invalid OTP. Please check and try again.' },
                { status: 400 }
            );
        }

        console.log(`[OTP Verify] OTP verified successfully for ${email}`);

        // OTP is valid - delete it (single use)
        global.otpStorage.delete(email);

        return NextResponse.json({
            success: true,
            message: 'OTP verified successfully'
        });

    } catch (error) {
        console.error('Error verifying OTP:', error);
        return NextResponse.json(
            { error: 'Failed to verify OTP', details: error.message },
            { status: 500 }
        );
    }
}
