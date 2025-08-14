
// Import the functions you need from the SDKs you need
import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// This is the correct way to access environment variables in Next.js for client-side code.
// The NEXT_PUBLIC_ prefix is essential.
const firebaseConfig = {
  apiKey: "AIzaSyCFJKD3D81bsNfrnmCIjvdsaVsFVZhLQRc",
  authDomain: "fgc-trips.firebaseapp.com",
  projectId: "fgc-trips",
  storageBucket: "fgc-trips.firebasestorage.app",
  messagingSenderId: "167607992129",
  appId: "1:167607992129:web:11f3fa99fb3cd23e4fabc0"
};

// Initialize Firebase
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
}

const db = getFirestore(app);

export { app, db };
