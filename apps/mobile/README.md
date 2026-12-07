# Prime Physio Mobile

Expo SDK 52 + React Native application for iOS and Android.

## Run
From the repository root:
```bash
npm install
npm run dev:mobile
```

Then press `i` for the iOS simulator or `a` for an Android emulator. Physical devices can scan the Expo QR code.

## Configuration
Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_BASE_URL` to the existing backend URL reachable from the device. Do not use localhost for a physical phone unless the backend is running on the phone itself.

## Backend connection
Set `EXPO_PUBLIC_API_BASE_URL` in `.env.local` to the backend base URL ending in `/api/v1/`. The sign-in screen uses `POST auth/login` and stores the access token in Expo SecureStore. Admin appointment management reads patients, physiotherapists and appointments from the backend and supports create, view, reschedule, reassign and cancel.

For iOS Simulator, `http://localhost:8000/api/v1/` usually reaches the backend running on your Mac. For a physical phone, use your Mac's LAN IP (for example, `http://192.168.1.20:8000/api/v1/`) and keep both devices on the same network. For Android Emulator, use `http://10.0.2.2:8000/api/v1/`.

The other patient and physiotherapist screens still contain demo data and are not yet connected to backend authentication flows.

## Routes
- Patient: Home, Appointments, Appointment Details, Visit History, Profile.
- Physiotherapist: Today, Appointments, Appointment Details, Session Summary.
- Admin: Overview, Patients, Physiotherapists, Appointments.

## Native behavior
The app uses native React Native views, Expo Router stack transitions, safe-area handling, Android ripple feedback and iOS/Android haptic selection on the shared primary button. Platform-specific sheets and date/time pickers should be introduced for workflows that need them.
