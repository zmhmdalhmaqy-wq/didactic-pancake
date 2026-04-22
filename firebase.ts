import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';

// ========== بيانات تجريبية (Mock Data) ==========
let MOCK_USERS: Record<string, any> = {
  'user-1': {
    uid: 'user-1',
    email: 'admin@omarhost.com',
    displayName: 'المشرف',
    photoURL: '',
    plan: 'unlimited',
    serverCount: 2,
    balance: 10000,
    role: 'admin',
    isBanned: false,
    telegram: '@admin',
    createdAt: new Date()
  },
  'user-2': {
    uid: 'user-2',
    email: 'user@omarhost.com',
    displayName: 'مستخدم عادي',
    photoURL: '',
    plan: 'free',
    serverCount: 1,
    balance: 500,
    role: 'user',
    isBanned: false,
    telegram: '@user',
    createdAt: new Date()
  }
};

let MOCK_SERVERS: Record<string, any> = {
  'server-1': {
    id: 'server-1',
    ownerId: 'user-1',
    name: 'سيرفر المشرف',
    language: 'python',
    status: 'running',
    plan: 'unlimited',
    ip: '192.168.1.100',
    cpu: 2.5,
    ram: 256,
    version: '3.11',
    mainFile: 'main.py',
    autoRenew: true,
    createdAt: new Date()
  },
  'server-2': {
    id: 'server-2',
    ownerId: 'user-2',
    name: 'سيرفر تجريبي',
    language: 'javascript',
    status: 'stopped',
    plan: 'free',
    ip: '192.168.1.101',
    cpu: 0,
    ram: 0,
    version: '18',
    mainFile: 'index.js',
    autoRenew: false,
    createdAt: new Date()
  }
};

let MOCK_RECHARGE_REQUESTS: Record<string, any> = {};

let MOCK_ACTIVITIES: Record<string, any> = {
  'act-1': {
    id: 'act-1',
    uid: 'user-1',
    type: 'account_created',
    description: 'تم إنشاء حساب المشرف',
    createdAt: new Date()
  }
};

let MOCK_GLOBAL_SETTINGS = {
  isSiteClosed: false,
  premiumPlanPrice: 300,
  allowFreePlans: true,
  allowPremiumPlans: true,
  siteName: 'OMAR HOST',
  maintenanceMessage: '',
  announcement: 'مرحباً بكم في منصة OMAR HOST - نسخة تجريبية',
  defaultBalance: 100,
  maxFreeServers: 1,
  transferNumber: '0912345678',
  contactUsername: '@RLH55',
  exemptedEmails: []
};

let nextUserId = 3;
let nextServerId = 3;
let nextRequestId = 1;
let nextActivityId = 2;

// ========== Mock Auth ==========
class MockAuth {
  currentUser: FirebaseUser | null = null;
  private listeners: Array<(user: FirebaseUser | null) => void> = [];

  async signInWithEmailAndPassword(email: string, password: string) {
    // البحث عن مستخدم بنفس البريد
    const userEntry = Object.entries(MOCK_USERS).find(([_, u]) => u.email === email);
    
    if (!userEntry) {
      throw new Error('auth/user-not-found');
    }
    
    const [uid, userData] = userEntry;
    
    this.currentUser = {
      uid: uid,
      email: email,
      displayName: userData.displayName,
      emailVerified: true,
      isAnonymous: false,
      metadata: {},
      providerData: [],
      refreshToken: 'mock-token-' + Date.now(),
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'mock-token',
      getIdTokenResult: async () => ({ 
        token: 'mock-token', 
        signInProvider: null, 
        expirationTime: '', 
        issuedAtTime: '', 
        authTime: '', 
        claims: {} 
      }),
      reload: async () => {},
      toJSON: () => ({}),
      phoneNumber: null,
      photoURL: null,
      providerId: 'password',
    } as FirebaseUser;
    
    // إعلام المستمعين
    this.listeners.forEach(listener => listener(this.currentUser));
    
    return { user: this.currentUser };
  }

  async createUserWithEmailAndPassword(email: string, password: string) {
    const newUid = 'user-' + nextUserId++;
    
    const newUser = {
      uid: newUid,
      email: email,
      displayName: '',
      photoURL: '',
      plan: 'free',
      serverCount: 0,
      balance: MOCK_GLOBAL_SETTINGS.defaultBalance,
      role: 'user',
      isBanned: false,
      createdAt: new Date()
    };
    
    MOCK_USERS[newUid] = newUser;
    
    this.currentUser = {
      uid: newUid,
      email: email,
      displayName: '',
      emailVerified: false,
      isAnonymous: false,
      metadata: {},
      providerData: [],
      refreshToken: 'mock-token-' + Date.now(),
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'mock-token',
      getIdTokenResult: async () => ({ 
        token: 'mock-token', 
        signInProvider: null, 
        expirationTime: '', 
        issuedAtTime: '', 
        authTime: '', 
        claims: {} 
      }),
      reload: async () => {},
      toJSON: () => ({}),
      phoneNumber: null,
      photoURL: null,
      providerId: 'password',
    } as FirebaseUser;
    
    this.listeners.forEach(listener => listener(this.currentUser));
    
    return { user: this.currentUser };
  }

  async signOut() {
    this.currentUser = null;
    this.listeners.forEach(listener => listener(null));
  }

  onAuthStateChanged(callback: (user: FirebaseUser | null) => void) {
    this.listeners.push(callback);
    callback(this.currentUser);
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) this.listeners.splice(index, 1);
    };
  }
}

const mockAuth = new MockAuth();

// ========== Helper Functions ==========
function generateId() {
  return 'mock-' + Date.now() + '-' + Math.random().toString(36).substring(2, 8);
}

// ========== Mock Firestore ==========
const mockCollection = (path: string) => {
  return {
    path,
    onSnapshot: (callback: (snapshot: any) => void) => {
      let data: any[] = [];
      
      if (path === 'users') {
        data = Object.values(MOCK_USERS);
      } else if (path === 'servers') {
        data = Object.values(MOCK_SERVERS);
      } else if (path === 'rechargeRequests') {
        data = Object.values(MOCK_RECHARGE_REQUESTS);
      } else if (path === 'activities') {
        data = Object.values(MOCK_ACTIVITIES);
      }
      
      callback({
        docs: data.map(item => ({ 
          id: item.id, 
          data: () => ({ ...item }),
          exists: true 
        })),
        forEach: (fn: any) => data.forEach(item => fn({ 
          id: item.id, 
          data: () => ({ ...item }) 
        }))
      });
      
      return () => {};
    },
    addDoc: async (data: any) => {
      const newId = path === 'rechargeRequests' ? 'req-' + nextRequestId++ : generateId();
      const newDoc = { id: newId, ...data };
      
      if (path === 'rechargeRequests') {
        MOCK_RECHARGE_REQUESTS[newId] = newDoc;
      } else if (path === 'activities') {
        MOCK_ACTIVITIES[newId] = newDoc;
      }
      
      console.log(`[MOCK] Added to ${path}:`, newId);
      return { id: newId };
    },
    getDocs: async () => {
      let data: any[] = [];
      if (path === 'users') data = Object.values(MOCK_USERS);
      else if (path === 'servers') data = Object.values(MOCK_SERVERS);
      
      return {
        docs: data.map(item => ({ id: item.id, data: () => ({ ...item }) })),
        forEach: (fn: any) => data.forEach(item => fn({ id: item.id, data: () => ({ ...item }) }))
      };
    }
  };
};

const mockDoc = (path: string, id: string) => {
  return {
    path,
    id,
    onSnapshot: (callback: (snapshot: any) => void) => {
      let data = null;
      
      if (path === 'users' && MOCK_USERS[id]) {
        data = MOCK_USERS[id];
      } else if (path === 'servers' && MOCK_SERVERS[id]) {
        data = MOCK_SERVERS[id];
      } else if (path === 'config') {
        data = MOCK_GLOBAL_SETTINGS;
      }
      
      callback({
        exists: !!data,
        data: () => ({ ...data }),
        id: id
      });
      
      return () => {};
    },
    updateDoc: async (updates: any) => {
      if (path === 'users' && MOCK_USERS[id]) {
        MOCK_USERS[id] = { ...MOCK_USERS[id], ...updates };
      } else if (path === 'servers' && MOCK_SERVERS[id]) {
        MOCK_SERVERS[id] = { ...MOCK_SERVERS[id], ...updates };
      } else if (path === 'config') {
        MOCK_GLOBAL_SETTINGS = { ...MOCK_GLOBAL_SETTINGS, ...updates };
      }
      console.log(`[MOCK] Updated ${path}/${id}:`, updates);
    },
    deleteDoc: async () => {
      if (path === 'users') delete MOCK_USERS[id];
      else if (path === 'servers') delete MOCK_SERVERS[id];
      console.log(`[MOCK] Deleted ${path}/${id}`);
    },
    getDoc: async () => {
      let data = null;
      if (path === 'users' && MOCK_USERS[id]) data = MOCK_USERS[id];
      else if (path === 'servers' && MOCK_SERVERS[id]) data = MOCK_SERVERS[id];
      return { exists: !!data, data: () => ({ ...data }), id };
    }
  };
};

const mockQuery = (collectionRef: any, ...conditions: any[]) => {
  return { ...collectionRef, conditions };
};

const mockWhere = (field: string, op: string, value: any) => ({ field, op, value });
const mockOrderBy = (field: string, direction?: string) => ({ field, direction });
const mockLimit = (limit: number) => ({ limit });

const mockGetDocs = async (query: any) => {
  let data: any[] = [];
  
  if (query.path === 'users') {
    data = Object.values(MOCK_USERS);
    // تطبيق شرط where إذا وجد
    if (query.conditions) {
      for (const condition of query.conditions) {
        if (condition.field === 'email') {
          data = data.filter(u => u.email === condition.value);
        }
      }
    }
  } else if (query.path === 'servers') {
    data = Object.values(MOCK_SERVERS);
    if (query.conditions) {
      for (const condition of query.conditions) {
        if (condition.field === 'ownerId') {
          data = data.filter(s => s.ownerId === condition.value);
        }
      }
    }
  }
  
  return {
    docs: data.map(item => ({ id: item.id, data: () => ({ ...item }) })),
    empty: data.length === 0,
    forEach: (fn: any) => data.forEach(item => fn({ id: item.id, data: () => ({ ...item }) }))
  };
};

const mockGetDoc = async (ref: any) => {
  if (ref.path === 'config') {
    return { exists: true, data: () => ({ ...MOCK_GLOBAL_SETTINGS }), id: 'global' };
  }
  return { exists: false, data: () => null, id: ref.id };
};

const mockSetDoc = async (ref: any, data: any) => {
  if (ref.path === 'config') {
    MOCK_GLOBAL_SETTINGS = { ...MOCK_GLOBAL_SETTINGS, ...data };
  }
  console.log(`[MOCK] Set ${ref.path}:`, data);
};

const mockAddDoc = async (collectionRef: any, data: any) => {
  const newId = generateId();
  const newDoc = { id: newId, ...data };
  
  if (collectionRef.path === 'rechargeRequests') {
    MOCK_RECHARGE_REQUESTS[newId] = newDoc;
  } else if (collectionRef.path === 'activities') {
    MOCK_ACTIVITIES[newId] = newDoc;
  }
  
  return { id: newId };
};

// ========== Exports ==========
export const db = {
  collection: mockCollection,
  doc: mockDoc,
  getDoc: mockGetDoc,
  getDocs: mockGetDocs,
  updateDoc: async (ref: any, data: any) => ref.updateDoc(data),
  deleteDoc: async (ref: any) => ref.deleteDoc(),
  addDoc: mockAddDoc,
  setDoc: mockSetDoc,
  onSnapshot: (ref: any, callback: any) => {
    if (typeof ref.onSnapshot === 'function') {
      return ref.onSnapshot(callback);
    }
    callback({ exists: true, data: () => ({}) });
    return () => {};
  },
  serverTimestamp: () => new Date(),
  Timestamp: { now: () => new Date() }
};

export const collection = mockCollection;
export const doc = mockDoc;
export const query = mockQuery;
export const where = mockWhere;
export const orderBy = mockOrderBy;
export const limit = mockLimit;
export const getDoc = mockGetDoc;
export const getDocs = mockGetDocs;
export const updateDoc = async (ref: any, data: any) => ref.updateDoc(data);
export const deleteDoc = async (ref: any) => ref.deleteDoc();
export const addDoc = mockAddDoc;
export const setDoc = mockSetDoc;
export const onSnapshot = (ref: any, callback: any) => {
  if (typeof ref.onSnapshot === 'function') {
    return ref.onSnapshot(callback);
  }
  callback({ exists: true, data: () => ({}) });
  return () => {};
};
export const serverTimestamp = () => new Date();
export const Timestamp = { now: () => new Date() };

// Auth exports
export const auth = mockAuth as any;
export { onAuthStateChanged, signOut };
export type { FirebaseUser };