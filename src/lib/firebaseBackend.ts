import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { db, auth, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  Client,
  Campaign,
  PressRelease,
  MediaCoverage,
  CaseStudy,
  BlogPost,
  MediaAsset,
  Testimonial,
  Inquiry,
  Consultation,
  Message,
  ClientReport,
} from '../types';
import {
  INITIAL_CLIENTS,
  INITIAL_CAMPAIGNS,
  INITIAL_PRESS_RELEASES,
  INITIAL_MEDIA_COVERAGE,
  INITIAL_CASE_STUDIES,
  INITIAL_BLOG_POSTS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_TESTIMONIALS,
  INITIAL_CLIENT_REPORTS,
} from '../data/mockData';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'girishwakode9@gmail.com';
const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeId(prefix: string, rawId?: string): string {
  const candidate = (rawId || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, 128);
  return ID_REGEX.test(candidate) ? candidate : `${prefix}-${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function clampList(arr: unknown, maxItems: number, maxItemLen = 160): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((x): x is string => typeof x === 'string')
    .slice(0, maxItems)
    .map((s) => s.trim().slice(0, maxItemLen));
}

function normalizeDoc<T extends Record<string, any>>(data: any): T {
  const out: Record<string, any> = { ...data };
  if (out.createdAt instanceof Timestamp) {
    out.createdAt = out.createdAt.toDate().toISOString();
  }
  if (out.updatedAt instanceof Timestamp) {
    out.updatedAt = out.updatedAt.toDate().toISOString();
  }
  return out as T;
}

export async function isFirebaseAdmin(user: FirebaseUser | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    return adminDoc.exists();
  } catch {
    return false;
  }
}

export async function signInAdminWithGoogle(): Promise<{
  success: boolean;
  user?: { id: string; email: string; name: string; role: 'ADMIN'; photoURL?: string | null };
  error?: string;
}> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    const isAdmin = await isFirebaseAdmin(fbUser);
    if (!isAdmin) {
      await signOut(auth);
      return {
        success: false,
        error: `Access denied for ${fbUser.email || 'this account'}. Only authorized GSRelation admin accounts can access the Command Center.`,
      };
    }

    return {
      success: true,
      user: {
        id: fbUser.uid,
        email: fbUser.email || '',
        name: fbUser.displayName || 'Executive Admin',
        role: 'ADMIN',
        photoURL: fbUser.photoURL,
      },
    };
  } catch (err: any) {
    if (err?.code === 'auth/popup-closed-by-user') {
      return { success: false, error: 'Google sign-in popup was closed before completing authentication.' };
    }
    if (err?.code === 'auth/popup-blocked') {
      return {
        success: false,
        error: 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.',
      };
    }
    if (err?.code === 'auth/unauthorized-domain') {
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return {
        success: false,
        error: `Domain "${currentHost}" is not yet authorized in Firebase Console > Authentication > Settings > Authorized domains. Add "${currentHost}" there and refresh.`,
      };
    }
    return { success: false, error: err?.message || 'Google authentication failed.' };
  }
}

export async function signOutFirebaseAdmin(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore sign-out errors
  }
}

// =====================================================
// PUBLIC & ADMIN FIRESTORE QUERIES
// =====================================================

export async function fetchPublishedPressReleases(): Promise<PressRelease[]> {
  const path = 'pressReleases';
  try {
    const q = query(collection(db, path), where('status', '==', 'PUBLISHED'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<PressRelease>(d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPressReleaseBySlugPublic(slugOrId: string): Promise<PressRelease | null> {
  const path = 'pressReleases';
  try {
    const qBySlug = query(
      collection(db, path),
      where('status', '==', 'PUBLISHED'),
      where('slug', '==', slugOrId)
    );
    const snap = await getDocs(qBySlug);
    if (!snap.empty) {
      return normalizeDoc<PressRelease>(snap.docs[0].data());
    }
    if (ID_REGEX.test(slugOrId)) {
      const byId = await getDoc(doc(db, path, slugOrId));
      if (byId.exists() && byId.data().status === 'PUBLISHED') {
        return normalizeDoc<PressRelease>(byId.data());
      }
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${path}/${slugOrId}`);
  }
}

export async function fetchAllPressReleasesAdmin(): Promise<PressRelease[]> {
  const path = 'pressReleases';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => normalizeDoc<PressRelease>(d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublicCollection<T extends Record<string, any>>(path: string): Promise<T[]> {
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => normalizeDoc<T>(d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAdminCollection<T extends Record<string, any>>(path: string): Promise<T[]> {
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => normalizeDoc<T>(d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeAdminCollection<T extends Record<string, any>>(
  path: string,
  onData: (items: T[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, path),
    (snap) => {
      onData(snap.docs.map((d) => normalizeDoc<T>(d.data())));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// =====================================================
// PUBLIC MUTATIONS (STRICT BLUEPRINT VALIDATION)
// =====================================================

export async function createInquiryInFirestore(input: Partial<Inquiry>): Promise<Inquiry> {
  const id = sanitizeId('inq', input.id);
  const path = `inquiries/${id}`;
  const email = clampStr(input.email, 160);
  if (!EMAIL_REGEX.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  const nowIso = new Date().toISOString();
  const payload = {
    id,
    fullName: clampStr(input.fullName, 120) || 'Visitor',
    company: clampStr(input.company, 160) || 'Organization',
    email,
    phone: clampStr(input.phone, 40),
    serviceRequired: clampStr(input.serviceRequired, 160) || 'Strategic Media Relations',
    budgetRange: clampStr(input.budgetRange, 80) || 'Custom Retainer',
    message: clampStr(input.message, 3000) || 'Strategic inquiry submitted.',
    status: 'NEW' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'inquiries', id), payload);
    return {
      ...payload,
      createdAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createConsultationInFirestore(input: Partial<Consultation>): Promise<Consultation> {
  const id = sanitizeId('con', input.id);
  const path = `consultations/${id}`;
  const email = clampStr(input.email, 160);
  if (!EMAIL_REGEX.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  const nowIso = new Date().toISOString();
  const payload: Record<string, any> = {
    id,
    name: clampStr(input.name, 120) || 'Executive Lead',
    company: clampStr(input.company, 160) || 'Enterprise',
    email,
    phone: clampStr(input.phone, 40),
    preferredDate: clampStr(input.preferredDate, 40),
    preferredTime: clampStr(input.preferredTime, 40),
    service: clampStr(input.service, 160) || 'Strategic PR Consultation',
    projectDescription: clampStr(input.projectDescription, 3000),
    status: 'PENDING' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.meetingType && ['DISCOVERY', 'STRATEGY_SESSION', 'CRISIS_SYNC', 'QUARTERLY_REVIEW'].includes(input.meetingType)) {
    payload.meetingType = input.meetingType;
  }

  try {
    await setDoc(doc(db, 'consultations', id), payload);
    return {
      id,
      name: payload.name,
      company: payload.company,
      email: payload.email,
      phone: payload.phone,
      preferredDate: payload.preferredDate,
      preferredTime: payload.preferredTime,
      service: payload.service,
      projectDescription: payload.projectDescription,
      status: 'PENDING',
      meetingType: payload.meetingType,
      createdAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// =====================================================
// ADMIN MUTATIONS
// =====================================================

export async function logActivityInFirestore(
  action: string,
  category: 'PRESS_RELEASE' | 'CAMPAIGN' | 'CLIENT' | 'INQUIRY' | 'CONSULTATION' | 'SYSTEM',
  details?: string
): Promise<void> {
  if (!auth.currentUser) return;
  const id = sanitizeId('log');
  const path = `activityLogs/${id}`;
  const actor = auth.currentUser?.email || 'Executive Admin';
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      timestamp: new Date().toISOString(),
      action: clampStr(action, 120) || 'SYSTEM_EVENT',
      actor: clampStr(actor, 120) || 'Executive Admin',
      category,
      details: clampStr(details, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createClientInFirestore(input: Partial<Client>): Promise<Client> {
  const id = sanitizeId('cli', input.id);
  const path = `clients/${id}`;
  const email = clampStr(input.email, 160);
  if (!EMAIL_REGEX.test(email)) {
    throw new Error('Valid client email is required.');
  }

  const joinedDate = clampStr(input.joinedDate, 40) || new Date().toISOString().split('T')[0];
  const payload: Record<string, any> = {
    id,
    name: clampStr(input.name, 160) || 'New Client',
    email,
    industry: clampStr(input.industry, 120) || 'Enterprise',
    status: input.status && ['ACTIVE', 'ONBOARDING', 'PAUSED', 'ARCHIVED'].includes(input.status) ? input.status : 'ACTIVE',
    joinedDate,
    activeCampaignsCount: typeof input.activeCampaignsCount === 'number' ? Math.max(0, Math.min(500, Math.floor(input.activeCampaignsCount))) : 1,
    portalAccess: typeof input.portalAccess === 'boolean' ? input.portalAccess : true,
    contactPerson: clampStr(input.contactPerson, 120),
    phone: clampStr(input.phone, 40),
    dedicatedLead: clampStr(input.dedicatedLead, 120),
    retainerAmount: clampStr(input.retainerAmount, 60),
    brandSummary: clampStr(input.brandSummary, 2000),
    sourceConsultationId: clampStr(input.sourceConsultationId, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'clients', id), payload);
    await logActivityInFirestore('CLIENT_ONBOARDED', 'CLIENT', `Onboarded ${payload.name}`);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
    } as unknown as Client;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteClientInFirestore(id: string): Promise<void> {
  const safeId = sanitizeId('cli', id);
  const path = `clients/${safeId}`;
  try {
    await deleteDoc(doc(db, 'clients', safeId));
    await logActivityInFirestore('CLIENT_ARCHIVED', 'CLIENT', `Archived client ${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createPressReleaseInFirestore(input: Partial<PressRelease>): Promise<PressRelease> {
  const id = sanitizeId('pr', input.id);
  const path = `pressReleases/${id}`;
  const title = clampStr(input.title, 240) || 'Press Announcement';
  const slug = clampStr(
    input.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    200
  );

  const payload: Record<string, any> = {
    id,
    title,
    subtitle: clampStr(input.subtitle, 360),
    slug,
    company: clampStr(input.company, 160) || 'GSRelation Client',
    date: clampStr(input.date, 40) || new Date().toISOString().split('T')[0],
    summary: clampStr(input.summary, 1000),
    category: clampStr(input.category, 80) || 'CORPORATE',
    featuredImage: clampStr(input.featuredImage || input.image, 600),
    content: clampStr(input.content, 25000) || title,
    mediaContact: input.mediaContact || {
      name: 'GSRelation Media Desk',
      email: 'press@gsrelation.in',
      phone: '+91 88059 15047',
    },
    status: input.status && ['PUBLISHED', 'DRAFT', 'SCHEDULED'].includes(input.status) ? input.status : 'PUBLISHED',
    tags: clampList(input.tags, 15, 60),
    views: typeof input.views === 'number' ? Math.max(0, Math.floor(input.views)) : 0,
    downloads: typeof input.downloads === 'number' ? Math.max(0, Math.floor(input.downloads)) : 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'pressReleases', id), payload);
    await logActivityInFirestore('PRESS_RELEASE_PUBLISHED', 'PRESS_RELEASE', `Published "${title}"`);
    return payload as unknown as PressRelease;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePressReleaseInFirestore(id: string): Promise<void> {
  const safeId = sanitizeId('pr', id);
  const path = `pressReleases/${safeId}`;
  try {
    await deleteDoc(doc(db, 'pressReleases', safeId));
    await logActivityInFirestore('PRESS_RELEASE_DELETED', 'PRESS_RELEASE', `Deleted release ${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createMediaCoverageInFirestore(input: Partial<MediaCoverage>): Promise<MediaCoverage> {
  const id = sanitizeId('cov', input.id);
  const path = `mediaCoverage/${id}`;
  const headline = clampStr(input.headline || input.articleTitle, 300) || 'Media Placement';
  const outlet = clampStr(input.publication || input.outletName, 140) || 'The Economic Times';
  const payload: Record<string, any> = {
    id,
    publication: outlet,
    outletName: clampStr(input.outletName || input.publication, 140) || outlet,
    publicationTier: clampStr(input.publicationTier, 60) || 'TIER_1',
    headline,
    articleTitle: clampStr(input.articleTitle || input.headline, 300) || headline,
    url: clampStr(input.url, 600) || 'https://economictimes.indiatimes.com',
    date: clampStr(input.date, 40) || new Date().toISOString().split('T')[0],
    category: clampStr(input.category, 80) || 'Business & Innovation',
    clientId: clampStr(input.clientId, 128) || 'cli-1',
    clientName: clampStr(input.clientName, 160) || 'Client',
    reach: clampStr(input.reach, 80) || '2.5M Impressions',
    sentiment: clampStr(input.sentiment, 40) || 'POSITIVE',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'mediaCoverage', id), payload);
    await logActivityInFirestore('MEDIA_HIT_LOGGED', 'CAMPAIGN', `Logged ${payload.outletName} placement`);
    return payload as unknown as MediaCoverage;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteMediaCoverageInFirestore(id: string): Promise<void> {
  const safeId = sanitizeId('cov', id);
  const path = `mediaCoverage/${safeId}`;
  try {
    await deleteDoc(doc(db, 'mediaCoverage', safeId));
    await logActivityInFirestore('MEDIA_HIT_REMOVED', 'CAMPAIGN', `Removed media hit ${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateInquiryStatusInFirestore(
  id: string,
  status: Inquiry['status']
): Promise<void> {
  const safeId = sanitizeId('inq', id);
  const path = `inquiries/${safeId}`;
  try {
    await updateDoc(doc(db, 'inquiries', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivityInFirestore('INQUIRY_UPDATED', 'INQUIRY', `Marked inquiry ${safeId} as ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateConsultationStatusInFirestore(
  id: string,
  status: Consultation['status'],
  conversationNotes?: string
): Promise<void> {
  const safeId = sanitizeId('con', id);
  const path = `consultations/${safeId}`;
  const updates: Record<string, any> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (typeof conversationNotes === 'string') {
    updates.conversationNotes = clampStr(conversationNotes, 3000);
  }
  try {
    await updateDoc(doc(db, 'consultations', safeId), updates);
    await logActivityInFirestore('CONSULTATION_UPDATED', 'CONSULTATION', `Marked consultation ${safeId} as ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteConsultationInFirestore(id: string): Promise<void> {
  const safeId = sanitizeId('con', id);
  const path = `consultations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'consultations', safeId));
    await logActivityInFirestore('CONSULTATION_DELETED', 'CONSULTATION', `Deleted consultation ${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createMessageInFirestore(input: Partial<Message>): Promise<Message> {
  const id = sanitizeId('msg', input.id);
  const path = `messages/${id}`;
  const timestamp = new Date().toISOString();
  const payload = {
    id,
    senderId: clampStr(input.senderId || auth.currentUser?.uid, 128) || 'admin',
    senderName: clampStr(input.senderName || auth.currentUser?.displayName, 120) || 'Executive User',
    senderRole: (input.senderRole && ['ADMIN', 'PR_TEAM', 'CLIENT', 'PUBLIC'].includes(input.senderRole)
      ? input.senderRole
      : 'CLIENT') as Message['senderRole'],
    recipientRole: (input.recipientRole && ['ADMIN', 'PR_TEAM', 'CLIENT', 'PUBLIC'].includes(input.recipientRole)
      ? input.recipientRole
      : 'PR_TEAM') as Message['recipientRole'],
    clientId: clampStr(input.clientId, 128) || 'cli-1',
    text: clampStr(input.text, 3000) || 'Message',
    timestamp,
    isRead: Boolean(input.isRead),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'messages', id), payload);
    return {
      ...payload,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function seedInitialFirestoreData(forceReseedLogs = false): Promise<{ seededCollections: number }> {
  let seededCollections = 0;
  const seedGroup = async (colName: string, items: any[], mapItem: (x: any) => any) => {
    const existingSnap = await getDocs(collection(db, colName));
    if (!existingSnap.empty) return;
    seededCollections += 1;
    for (const item of items) {
      const mapped = mapItem(item);
      const id = sanitizeId(colName.slice(0, 3), mapped.id);
      await setDoc(doc(db, colName, id), {
        ...mapped,
        id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  try {
    await seedGroup('clients', INITIAL_CLIENTS, (c) => ({
      id: c.id,
      name: clampStr(c.name, 160) || 'Client',
      company: clampStr(c.company || c.name, 160),
      email: clampStr(c.email, 160) || 'press@gsrelation.in',
      industry: clampStr(c.industry, 120) || 'Enterprise',
      logoText: clampStr(c.logoText, 20),
      status: c.status || 'ACTIVE',
      joinedDate: clampStr(c.joinedDate, 40) || '2024-01-01',
      activeCampaignsCount: typeof c.activeCampaignsCount === 'number' ? Math.max(0, Math.min(500, Math.floor(c.activeCampaignsCount))) : 1,
      portalAccess: Boolean(c.portalAccess),
      contactPerson: clampStr(c.contactPerson, 120),
      phone: clampStr(c.phone, 40),
      dedicatedLead: clampStr(c.dedicatedLead, 120),
      assignedDirector: clampStr(c.assignedDirector, 120),
      retainerAmount: clampStr(c.retainerAmount, 60),
      brandSummary: clampStr(c.brandSummary, 2000),
    }));

    await seedGroup('campaigns', INITIAL_CAMPAIGNS, (c) => ({
      id: c.id,
      clientId: sanitizeId('cli', c.clientId),
      clientName: clampStr(c.clientName, 160),
      name: clampStr(c.name, 200),
      title: clampStr(c.title || c.name, 200),
      status: c.status || 'ACTIVE',
      startDate: clampStr(c.startDate, 40) || '2024-01-01',
      endDate: clampStr(c.endDate, 40) || '2024-12-31',
      objective: clampStr(c.objective, 1500) || 'Strategic PR Campaign',
      progress: typeof c.progress === 'number' ? Math.max(0, Math.min(100, Math.floor(c.progress))) : 50,
      budget: clampStr(c.budget, 60),
      targetOutlets: clampList(c.targetOutlets, 20, 120),
      metrics: c.metrics || {},
      highlights: clampList(c.highlights, 20, 200),
    }));

    await seedGroup('pressReleases', INITIAL_PRESS_RELEASES, (p) => ({
      id: p.id,
      title: clampStr(p.title, 240) || 'Press Announcement',
      subtitle: clampStr(p.subtitle, 360),
      slug: clampStr(p.slug, 200),
      company: clampStr(p.company, 160),
      date: clampStr(p.date, 40),
      dateline: clampStr(p.dateline, 120),
      author: clampStr(p.author, 120),
      summary: clampStr(p.summary, 1000),
      category: clampStr(p.category, 80) || 'CORPORATE',
      image: clampStr(p.image, 600),
      featuredImage: clampStr(p.featuredImage || p.image, 600),
      content: clampStr(p.content, 25000) || clampStr(p.title, 240) || 'Release Content',
      boilerplate: clampStr(p.boilerplate, 2500),
      mediaContact: p.mediaContact || {},
      status: p.status || 'PUBLISHED',
      tags: clampList(p.tags, 15, 60),
      views: typeof p.views === 'number' ? Math.max(0, Math.floor(p.views)) : 0,
      downloads: typeof p.downloads === 'number' ? Math.max(0, Math.floor(p.downloads)) : 0,
      clientId: clampStr(p.clientId, 128),
    }));

    await seedGroup('mediaCoverage', INITIAL_MEDIA_COVERAGE, (m) => ({
      id: m.id,
      publication: clampStr(m.publication || m.outletName, 140),
      outletName: clampStr(m.outletName || m.publication, 140),
      publicationTier: clampStr(m.publicationTier, 60),
      headline: clampStr(m.headline || m.articleTitle, 300),
      articleTitle: clampStr(m.articleTitle || m.headline, 300),
      url: clampStr(m.url, 600) || 'https://gsrelation.com',
      date: clampStr(m.date, 40) || '2024-08-01',
      category: clampStr(m.category, 80) || 'Corporate',
      clientId: clampStr(m.clientId, 128) || 'cli-1',
      clientName: clampStr(m.clientName, 160),
      campaignId: clampStr(m.campaignId, 128),
      campaignName: clampStr(m.campaignName, 200),
      reach: clampStr(m.reach, 80) || '1M+',
      reachNumeric: typeof m.reachNumeric === 'number' ? m.reachNumeric : 1000000,
      engagement: clampStr(m.engagement, 80),
      sentiment: clampStr(m.sentiment, 40) || 'POSITIVE',
      quote: clampStr(m.quote, 1000),
      snippet: clampStr(m.snippet, 1000),
      author: clampStr(m.author, 120),
    }));

    await seedGroup('caseStudies', INITIAL_CASE_STUDIES, (cs) => ({
      id: cs.id,
      slug: clampStr(cs.slug, 200) || sanitizeId('cs', cs.id),
      title: clampStr(cs.title, 240) || 'Case Study',
      client: clampStr(cs.client, 160),
      clientName: clampStr(cs.clientName || cs.client, 160),
      industry: clampStr(cs.industry, 120) || 'Enterprise',
      campaignType: clampStr(cs.campaignType, 120),
      serviceType: clampStr(cs.serviceType, 120),
      heroImage: clampStr(cs.heroImage, 600) || 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800',
      summary: clampStr(cs.summary, 1500) || 'Case study overview',
      headlineMetric: clampStr(cs.headlineMetric, 120),
      date: clampStr(cs.date, 40),
      challenge: clampStr(cs.challenge, 5000) || 'Strategic communications challenge',
      strategy: clampStr(cs.strategy, 5000) || 'Integrated media strategy',
      execution: clampStr(cs.execution, 5000),
      metrics: cs.metrics || {},
      results: cs.results || {},
      testimonial: cs.testimonial || {},
      featured: Boolean(cs.featured),
      mediaOutlets: clampList(cs.mediaOutlets, 20, 120),
      tier1Outlets: clampList(cs.tier1Outlets, 20, 120),
    }));

    await seedGroup('blogPosts', INITIAL_BLOG_POSTS, (b) => ({
      id: b.id,
      title: clampStr(b.title, 240) || 'Insight Article',
      slug: clampStr(b.slug, 200) || sanitizeId('bp', b.id),
      excerpt: clampStr(b.excerpt, 800),
      summary: clampStr(b.summary, 800),
      content: clampStr(b.content, 30000) || 'Editorial content',
      category: clampStr(b.category, 80) || 'Strategic Communications',
      author: b.author || {},
      date: clampStr(b.date, 40) || '2024-08-01',
      readTime: clampStr(b.readTime, 40) || '5 min read',
      image: clampStr(b.image, 600),
      heroImage: clampStr(b.heroImage, 600),
      featuredImage: clampStr(b.featuredImage, 600),
      tags: clampList(b.tags, 15, 60),
      popular: Boolean(b.popular),
      views: typeof b.views === 'number' ? Math.max(0, Math.floor(b.views)) : 0,
    }));

    await seedGroup('mediaAssets', INITIAL_MEDIA_ASSETS, (a) => ({
      id: a.id,
      title: clampStr(a.title, 200) || 'Media Asset',
      type: a.type || 'PHOTOS',
      format: clampStr(a.format, 40) || 'JPG',
      size: clampStr(a.size, 40),
      fileSize: clampStr(a.fileSize || a.size, 40),
      dimensions: clampStr(a.dimensions, 40),
      duration: clampStr(a.duration, 40),
      downloadUrl: clampStr(a.downloadUrl, 600) || '#',
      previewUrl: clampStr(a.previewUrl, 600) || '#',
      category: clampStr(a.category, 80) || 'Editorial',
      tags: clampList(a.tags, 15, 60),
      description: clampStr(a.description, 1000) || clampStr(a.title, 200) || 'Asset',
      dateAdded: clampStr(a.dateAdded, 40),
      clientName: clampStr(a.clientName, 160),
    }));

    await seedGroup('testimonials', INITIAL_TESTIMONIALS, (t) => ({
      id: t.id,
      clientName: clampStr(t.clientName, 120),
      authorName: clampStr(t.authorName || t.clientName, 120),
      position: clampStr(t.position, 120),
      authorTitle: clampStr(t.authorTitle || t.position, 120),
      company: clampStr(t.company, 160) || 'Partner Organization',
      photo: clampStr(t.photo, 600),
      authorAvatar: clampStr(t.authorAvatar || t.photo, 600),
      quote: clampStr(t.quote, 1500) || 'Trusted strategic partner.',
      rating: typeof t.rating === 'number' ? Math.max(1, Math.min(5, t.rating)) : 5,
      metricsSnippet: clampStr(t.metricsSnippet, 200),
      industry: clampStr(t.industry, 120) || 'Enterprise',
    }));

    await seedGroup('reports', INITIAL_CLIENT_REPORTS, (r) => ({
      id: r.id,
      clientId: clampStr(r.clientId, 128) || 'cli-1',
      clientName: clampStr(r.clientName, 160),
      title: clampStr(r.title, 240) || 'Impact Report',
      period: clampStr(r.period, 80) || 'Q3 2024',
      generatedDate: clampStr(r.generatedDate, 40) || '2024-08-20',
      keyHighlights: clampList(r.keyHighlights, 20, 240),
      metrics: r.metrics || {},
      summary: clampStr(r.summary, 2000),
      executiveSummary: clampStr(r.executiveSummary || r.summary, 2000),
      fileSize: clampStr(r.fileSize, 40) || '2.4 MB',
      downloadFilename: clampStr(r.downloadFilename, 200),
    }));

    if (seededCollections > 0 || forceReseedLogs) {
      await logActivityInFirestore(
        'FIRESTORE_SYNC_COMPLETED',
        'SYSTEM',
        `Synchronized GSRelation live Firestore database (${seededCollections} new collections initialized)`
      );
    }

    return { seededCollections };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialFirestoreData');
  }
}

export async function exportFirestoreBackup(): Promise<Record<string, any[]>> {
  const [
    clients,
    campaigns,
    pressReleases,
    mediaCoverage,
    caseStudies,
    blogPosts,
    mediaAssets,
    testimonials,
    inquiries,
    consultations,
    reports,
    activityLogs,
  ] = await Promise.all([
    fetchAdminCollection<Client>('clients'),
    fetchPublicCollection<Campaign>('campaigns'),
    fetchAllPressReleasesAdmin(),
    fetchPublicCollection<MediaCoverage>('mediaCoverage'),
    fetchPublicCollection<CaseStudy>('caseStudies'),
    fetchPublicCollection<BlogPost>('blogPosts'),
    fetchPublicCollection<MediaAsset>('mediaAssets'),
    fetchPublicCollection<Testimonial>('testimonials'),
    fetchAdminCollection<Inquiry>('inquiries'),
    fetchAdminCollection<Consultation>('consultations'),
    fetchAdminCollection<ClientReport>('reports'),
    fetchAdminCollection<any>('activityLogs'),
  ]);

  return {
    clients,
    campaigns,
    pressReleases,
    mediaCoverage,
    caseStudies,
    blogPosts,
    mediaAssets,
    testimonials,
    inquiries,
    consultations,
    reports,
    activityLogs,
  };
}
