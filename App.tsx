/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, auth, db, doc, getDoc, setDoc, serverTimestamp, FirebaseUser, onSnapshot } from './firebase';
import { UserProfile, GlobalSettings } from './types';
import LandingPage from './pages/LandingPage';
import ErrorBoundary from './components/ErrorBoundary';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import ServerDetail from './pages/ServerDetail';
import AdminDashboard from './pages/AdminDashboard';
import RechargePage from './pages/RechargePage';
import Navbar from './components/Navbar';
import { AboutPage, ContactPage, PricingPage, PrivacyPolicy, TermsOfService } from './pages/StaticPages';
import { ShieldAlert, Lock } from 'lucide-react';

// حساب الأدمن الرئيسي
const ADMIN_EMAILS = ['admin@omarhost.com', 'omar@omarhost.com'];

interface AuthContextType {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  globalSettings: GlobalSettings | null;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  globalSettings: null,
  refreshProfile: async () => {},
});

export const useAuth = () => useContext(AuthContext);

function MaintenancePage({ message }: { message?: string }) {
  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center px-4 text-center" dir="rtl">
      <div className="max-w-md">
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Lock className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-4xl font-black tracking-tighter mb-4">الموقع مغلق حالياً</h1>
        <p className="text-gray-400 text-lg">{message || 'نحن نقوم ببعض التحديثات الضرورية. يرجى العودة لاحقاً.'}</p>
      </div>
    </div>
  );
}

function BannedPage() {
  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center px-4 text-center" dir="rtl">
      <div className="max-w-md">
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShieldAlert className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-4xl font-black tracking-tighter mb-4">حسابك محظور</h1>
        <p className="text-gray-400 text-lg">لقد تم حظر حسابك من قبل المشرف. يرجى التواصل مع الدعم للمزيد من المعلومات.</p>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (uid: string) => {
    try {
      const currentEmail = auth.currentUser?.email || '';
      const isEmailAdmin = currentEmail ? ADMIN_EMAILS.includes(currentEmail.toLowerCase()) : false;
      
      const userDoc = await getDoc(doc(db, 'users', uid));
      if (userDoc.exists()) {
        const data = userDoc.data() as UserProfile;
        if (isEmailAdmin && data.role !== 'admin') {
          const updatedProfile = { ...data, role: 'admin' as const, plan: 'unlimited' as const };
          await setDoc(doc(db, 'users', uid), updatedProfile, { merge: true });
          setProfile(updatedProfile);
        } else {
          setProfile(data);
        }
      } else {
        const newProfile: UserProfile = {
          uid,
          email: currentEmail || 'user@example.com',
          displayName: auth.currentUser?.displayName || '',
          photoURL: auth.currentUser?.photoURL || '',
          plan: isEmailAdmin ? 'unlimited' : 'free',
          serverCount: 0,
          balance: globalSettings?.defaultBalance || 100,
          role: isEmailAdmin ? 'admin' : 'user',
          createdAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'users', uid), newProfile);
        setProfile(newProfile);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      // Mock profile in case of error
      setProfile({
        uid,
        email: auth.currentUser?.email || 'demo@omarhost.com',
        displayName: 'مستخدم',
        photoURL: '',
        plan: 'free',
        serverCount: 0,
        balance: 100,
        role: 'user',
        createdAt: new Date(),
      });
    }
  };

  useEffect(() => {
    const unsubscribeSettings = onSnapshot(doc(db, 'config', 'global'), (snapshot) => {
      if (snapshot.exists()) {
        setGlobalSettings(snapshot.data() as GlobalSettings);
      } else {
        const defaultSettings: GlobalSettings = {
          isSiteClosed: false,
          premiumPlanPrice: 300,
          allowFreePlans: true,
          allowPremiumPlans: true,
          siteName: 'OMAR HOST',
          defaultBalance: 100,
          maxFreeServers: 1,
          transferNumber: '0912345678',
          contactUsername: '@RLH55',
        };
        setGlobalSettings(defaultSettings);
      }
    }, (error) => {
      console.error('Error in global settings listener:', error);
      // Set default settings on error
      setGlobalSettings({
        isSiteClosed: false,
        premiumPlanPrice: 300,
        allowFreePlans: true,
        allowPremiumPlans: true,
        siteName: 'OMAR HOST',
        defaultBalance: 100,
        maxFreeServers: 1,
        transferNumber: '0912345678',
        contactUsername: '@RLH55',
      });
    });

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchProfile(currentUser.uid);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      unsubscribeSettings();
      unsubscribeAuth();
    };
  }, []);

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.uid);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isAdmin = profile?.role === 'admin';
  const isBanned = profile?.isBanned;
  const isExempted = globalSettings?.exemptedEmails?.includes(profile?.email || '');
  const isSiteClosed = globalSettings?.isSiteClosed && !isAdmin && !isExempted;

  if (isBanned) return <BannedPage />;
  if (isSiteClosed) return <MaintenancePage message={globalSettings?.maintenanceMessage} />;

  return (
    <AuthContext.Provider value={{ user, profile, loading, globalSettings, refreshProfile }}>
      <Router>
        <ErrorBoundary>
          <div className="min-h-screen bg-[#020617] text-white font-sans">
            <Navbar />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={!user ? <AuthPage /> : <Navigate to="/dashboard" />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/dashboard" element={user ? <Dashboard /> : <Navigate to="/auth" />} />
              <Route path="/server/:id" element={user ? <ServerDetail /> : <Navigate to="/auth" />} />
              <Route path="/recharge" element={user ? <RechargePage /> : <Navigate to="/auth" />} />
              <Route path="/admin" element={isAdmin ? <AdminDashboard /> : <Navigate to="/dashboard" />} />
            </Routes>
          </div>
        </ErrorBoundary>
      </Router>
    </AuthContext.Provider>
  );
}