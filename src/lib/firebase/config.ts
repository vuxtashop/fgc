import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';

// Configuração padrão do projeto fgc-trips (identificadores públicos do Web App Firebase).
// No Firebase App Hosting, FIREBASE_WEBAPP_CONFIG é injetada automaticamente pelo ambiente;
// também suportamos variáveis NEXT_PUBLIC_FIREBASE_* para ambientes customizados.
const FALLBACK_FIREBASE_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyCFJKD3D81bsNfrnmCIjvdsaVsFVZhLQRc',
  authDomain: 'fgc-trips.firebaseapp.com',
  projectId: 'fgc-trips',
  storageBucket: 'fgc-trips.firebasestorage.app',
  messagingSenderId: '167607992129',
  appId: '1:167607992129:web:11f3fa99fb3cd23e4fabc0',
};

function resolveFirebaseConfig(): FirebaseOptions {
  // 1. Firebase App Hosting injeta FIREBASE_WEBAPP_CONFIG automaticamente em build e runtime
  const appHostingConfigRaw = process.env.FIREBASE_WEBAPP_CONFIG;
  if (appHostingConfigRaw) {
    try {
      const parsed = JSON.parse(appHostingConfigRaw) as Partial<FirebaseOptions>;
      if (parsed.projectId && parsed.apiKey) {
        return {
          ...FALLBACK_FIREBASE_CONFIG,
          ...parsed,
        };
      }
    } catch {
      // Continua para o próximo método de resolução
    }
  }

  // 2. Variáveis NEXT_PUBLIC_FIREBASE_* explícitas
  if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
    return {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || FALLBACK_FIREBASE_CONFIG.authDomain,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || FALLBACK_FIREBASE_CONFIG.storageBucket,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || FALLBACK_FIREBASE_CONFIG.messagingSenderId,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || FALLBACK_FIREBASE_CONFIG.appId,
    };
  }

  // 3. Fallback estável para desenvolvimento local e build
  return FALLBACK_FIREBASE_CONFIG;
}

const firebaseConfig = resolveFirebaseConfig();

// Inicialização segura em padrão Singleton (evita bug de app undefined em HMR e Cloud Run)
const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Inicialização do Firestore com ignoreUndefinedProperties para evitar erros com campos opcionais
let db: Firestore;
try {
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
  });
} catch {
  // Se o Firestore já tiver sido inicializado nesta instância (HMR / warm server), reutiliza
  db = getFirestore(app);
}

export { app, db };
