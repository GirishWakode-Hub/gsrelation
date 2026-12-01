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
  MediaMention,
  ConciergeAction
} from '../types';
import {
  INITIAL_CLIENTS,
  INITIAL_CAMPAIGNS,
  INITIAL_PRESS_RELEASES,
  INITIAL_MEDIA_COVERAGE,
  INITIAL_CASE_STUDIES,
  INITIAL_BLOG_POSTS,
  INITIAL_TESTIMONIALS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_CLIENT_REPORTS
} from '../data/mockData';
import { auth } from '../firebase';
import {
  fetchPublishedPressReleases,
  fetchPressReleaseBySlugPublic,
  fetchAllPressReleasesAdmin,
  fetchPublicCollection,
  fetchAdminCollection,
  createInquiryInFirestore,
  createConsultationInFirestore,
  createClientInFirestore,
  deleteClientInFirestore,
  createPressReleaseInFirestore,
  deletePressReleaseInFirestore,
  createMediaCoverageInFirestore,
  deleteMediaCoverageInFirestore,
  updateInquiryStatusInFirestore,
  updateConsultationStatusInFirestore,
  deleteConsultationInFirestore,
  createMessageInFirestore,
  seedInitialFirestoreData,
} from './firebaseBackend';

async function fetchJSON<T>(url: string, options?: RequestInit, fallbackData?: T): Promise<T> {
  try {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    if (fallbackData !== undefined) {
      return fallbackData;
    }
    throw err;
  }
}

function hasFirebaseUser(): boolean {
  return Boolean(auth.currentUser);
}

export const api = {
  // Clients (PII-protected: Firestore read/write only when Firebase Admin is signed in)
  getClients: async () => {
    if (hasFirebaseUser()) {
      const items = await fetchAdminCollection<Client>('clients');
      if (items.length > 0) return items;
    }
    return fetchJSON<Client[]>('/api/clients', undefined, INITIAL_CLIENTS);
  },
  createClient: async (client: Partial<Client>) => {
    if (hasFirebaseUser()) {
      return createClientInFirestore(client);
    }
    return fetchJSON<Client>('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(client),
    });
  },
  updateClient: (id: string, client: Partial<Client>) =>
    fetchJSON<Client>(`/api/clients/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(client),
    }),
  deleteClient: async (id: string) => {
    if (hasFirebaseUser()) {
      await deleteClientInFirestore(id);
      return { id } as unknown as Client;
    }
    return fetchJSON<Client>(`/api/clients/${id}`, { method: 'DELETE' });
  },

  // Campaigns
  getCampaigns: async (clientId?: string) => {
    try {
      const items = await fetchPublicCollection<Campaign>('campaigns');
      if (items.length > 0) {
        return clientId ? items.filter((c) => c.clientId === clientId) : items;
      }
    } catch {
      // Fallback if offline
    }
    return fetchJSON<Campaign[]>(
      clientId ? `/api/campaigns?clientId=${clientId}` : '/api/campaigns',
      undefined,
      clientId ? INITIAL_CAMPAIGNS.filter((c) => c.clientId === clientId) : INITIAL_CAMPAIGNS
    );
  },
  createCampaign: (campaign: Partial<Campaign>) =>
    fetchJSON<Campaign>('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(campaign),
    }),
  updateCampaign: (id: string, campaign: Partial<Campaign>) =>
    fetchJSON<Campaign>(`/api/campaigns/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(campaign),
    }),
  deleteCampaign: (id: string) =>
    fetchJSON<Campaign>(`/api/campaigns/${id}`, { method: 'DELETE' }),

  // Press Releases
  getPressReleases: async () => {
    try {
      const items = hasFirebaseUser()
        ? await fetchAllPressReleasesAdmin()
        : await fetchPublishedPressReleases();
      if (items.length > 0) {
        return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      }
    } catch {
      // Fallback if offline
    }
    return fetchJSON<PressRelease[]>('/api/press-releases', undefined, INITIAL_PRESS_RELEASES);
  },
  getPressReleaseBySlug: async (slug: string) => {
    try {
      const found = await fetchPressReleaseBySlugPublic(slug);
      if (found) return found;
    } catch {
      // Fallback if offline
    }
    return fetchJSON<PressRelease>(
      `/api/press-releases/${slug}`,
      undefined,
      INITIAL_PRESS_RELEASES.find((p) => p.slug === slug || p.id === slug)
    );
  },
  createPressRelease: async (pr: Partial<PressRelease>) => {
    if (hasFirebaseUser()) {
      return createPressReleaseInFirestore(pr);
    }
    return fetchJSON<PressRelease>('/api/press-releases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pr),
    });
  },
  updatePressRelease: (id: string, pr: Partial<PressRelease>) =>
    fetchJSON<PressRelease>(`/api/press-releases/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pr),
    }),
  deletePressRelease: async (id: string) => {
    if (hasFirebaseUser()) {
      await deletePressReleaseInFirestore(id);
      return { id } as unknown as PressRelease;
    }
    return fetchJSON<PressRelease>(`/api/press-releases/${id}`, { method: 'DELETE' });
  },

  // Media Coverage
  getMediaCoverage: async (clientId?: string) => {
    try {
      const items = await fetchPublicCollection<MediaCoverage>('mediaCoverage');
      if (items.length > 0) {
        const sorted = items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        return clientId ? sorted.filter((m) => m.clientId === clientId) : sorted;
      }
    } catch {
      // Fallback if offline
    }
    return fetchJSON<MediaCoverage[]>(
      clientId ? `/api/media-coverage?clientId=${clientId}` : '/api/media-coverage',
      undefined,
      clientId ? INITIAL_MEDIA_COVERAGE.filter((m) => m.clientId === clientId) : INITIAL_MEDIA_COVERAGE
    );
  },
  createMediaCoverage: async (coverage: Partial<MediaCoverage>) => {
    if (hasFirebaseUser()) {
      return createMediaCoverageInFirestore(coverage);
    }
    return fetchJSON<MediaCoverage>('/api/media-coverage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(coverage),
    });
  },
  deleteMediaCoverage: async (id: string) => {
    if (hasFirebaseUser()) {
      await deleteMediaCoverageInFirestore(id);
      return { id } as unknown as MediaCoverage;
    }
    return fetchJSON<MediaCoverage>(`/api/media-coverage/${id}`, { method: 'DELETE' });
  },

  // Case Studies
  getCaseStudies: async () => {
    try {
      const items = await fetchPublicCollection<CaseStudy>('caseStudies');
      if (items.length > 0) return items;
    } catch {
      // Fallback if offline
    }
    return fetchJSON<CaseStudy[]>('/api/case-studies', undefined, INITIAL_CASE_STUDIES);
  },

  // Blog Posts
  getBlogPosts: async () => {
    try {
      const items = await fetchPublicCollection<BlogPost>('blogPosts');
      if (items.length > 0) return items;
    } catch {
      // Fallback if offline
    }
    return fetchJSON<BlogPost[]>('/api/blog-posts', undefined, INITIAL_BLOG_POSTS);
  },
  createBlogPost: (post: Partial<BlogPost>) =>
    fetchJSON<BlogPost>('/api/blog-posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(post),
    }),
  deleteBlogPost: (id: string) =>
    fetchJSON<BlogPost>(`/api/blog-posts/${id}`, { method: 'DELETE' }),

  // Media Assets
  getMediaAssets: async () => {
    try {
      const items = await fetchPublicCollection<MediaAsset>('mediaAssets');
      if (items.length > 0) return items;
    } catch {
      // Fallback if offline
    }
    return fetchJSON<MediaAsset[]>('/api/media-assets', undefined, INITIAL_MEDIA_ASSETS);
  },
  createMediaAsset: (asset: Partial<MediaAsset>) =>
    fetchJSON<MediaAsset>('/api/media-assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(asset),
    }),

  // Testimonials
  getTestimonials: async () => {
    try {
      const items = await fetchPublicCollection<Testimonial>('testimonials');
      if (items.length > 0) return items;
    } catch {
      // Fallback if offline
    }
    return fetchJSON<Testimonial[]>('/api/testimonials', undefined, INITIAL_TESTIMONIALS);
  },

  // Inquiries (Public creates go straight to Firestore; Admin reads from Firestore)
  getInquiries: async () => {
    if (hasFirebaseUser()) {
      const items = await fetchAdminCollection<Inquiry>('inquiries');
      return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }
    return fetchJSON<Inquiry[]>('/api/inquiries', undefined, []);
  },
  sendInquiry: async (inquiry: Partial<Inquiry>) => {
    const saved = await createInquiryInFirestore(inquiry);
    return { success: true, inquiry: saved };
  },
  updateInquiryStatus: async (id: string, status: Inquiry['status']) => {
    if (hasFirebaseUser()) {
      await updateInquiryStatusInFirestore(id, status);
      return { id, status } as unknown as Inquiry;
    }
    return fetchJSON<Inquiry>(`/api/inquiries/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  },

  // Consultations & Booked Conversations
  getConsultations: async (clientId?: string) => {
    if (hasFirebaseUser()) {
      const items = await fetchAdminCollection<Consultation>('consultations');
      const sorted = items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      return clientId ? sorted.filter((c) => c.clientId === clientId) : sorted;
    }
    return fetchJSON<Consultation[]>(
      clientId ? `/api/consultations?clientId=${clientId}` : '/api/consultations',
      undefined,
      []
    );
  },
  bookConsultation: async (consultation: Partial<Consultation>) => {
    const saved = await createConsultationInFirestore(consultation);
    return { success: true, consultation: saved };
  },
  consultationAssist: (payload: {
    action: 'smart_fill' | 'refine_goals' | 'generate_dossier';
    sentence?: string;
    rawText?: string;
    company?: string;
    service?: string;
    name?: string;
    goals?: string;
    preferredDate?: string;
    preferredTime?: string;
  }) =>
    fetchJSON<{
      success: boolean;
      data: any;
      isFallback?: boolean;
    }>('/api/ai/consultation-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateConsultation: (id: string, data: Partial<Consultation>) =>
    fetchJSON<Consultation>(`/api/consultations/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateConsultationStatus: async (
    id: string,
    status: Consultation['status'],
    conversationNotes?: string
  ) => {
    if (hasFirebaseUser()) {
      await updateConsultationStatusInFirestore(id, status, conversationNotes);
      return { id, status, conversationNotes } as unknown as Consultation;
    }
    return fetchJSON<Consultation>(`/api/consultations/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, conversationNotes }),
    });
  },
  deleteConsultation: async (id: string) => {
    if (hasFirebaseUser()) {
      await deleteConsultationInFirestore(id);
      return { id } as unknown as Consultation;
    }
    return fetchJSON<Consultation>(`/api/consultations/${id}`, { method: 'DELETE' });
  },

  // Messages
  getMessages: async (clientId?: string) => {
    if (hasFirebaseUser()) {
      try {
        const items = await fetchAdminCollection<Message>('messages');
        return clientId ? items.filter((m) => m.clientId === clientId) : items;
      } catch {
        // Fallback for non-admin users
      }
    }
    return fetchJSON<Message[]>(
      clientId ? `/api/messages?clientId=${clientId}` : '/api/messages',
      undefined,
      []
    );
  },
  sendMessage: async (msg: Partial<Message>) => {
    if (hasFirebaseUser()) {
      return createMessageInFirestore(msg);
    }
    return fetchJSON<Message>('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg),
    });
  },

  // Reports
  getReports: async (clientId?: string) => {
    if (hasFirebaseUser()) {
      const items = await fetchAdminCollection<ClientReport>('reports');
      if (items.length > 0) {
        return clientId ? items.filter((r) => r.clientId === clientId) : items;
      }
    }
    return fetchJSON<ClientReport[]>(
      clientId ? `/api/reports?clientId=${clientId}` : '/api/reports',
      undefined,
      clientId ? INITIAL_CLIENT_REPORTS.filter((r) => r.clientId === clientId) : INITIAL_CLIENT_REPORTS
    );
  },

  // AI PR Assistant
  callAiPRAssistant: (toolType: string, payload: any) =>
    fetchJSON<{ result: string; isFallback: boolean; disclaimer: string; error?: string }>(
      '/api/ai/pr-assistant',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolType, payload }),
      }
    ),

  // Analytics & Stats
  getStats: async () => {
    if (hasFirebaseUser()) {
      try {
        const [clients, campaigns, pressReleases, mediaCoverage, consultations, inquiries] = await Promise.all([
          fetchAdminCollection<Client>('clients'),
          fetchPublicCollection<Campaign>('campaigns'),
          fetchAllPressReleasesAdmin(),
          fetchPublicCollection<MediaCoverage>('mediaCoverage'),
          fetchAdminCollection<Consultation>('consultations'),
          fetchAdminCollection<Inquiry>('inquiries'),
        ]);
        const totalViews = pressReleases.reduce((acc, p) => acc + (p.views || 0), 0);
        const totalDownloads = pressReleases.reduce((acc, p) => acc + (p.downloads || 0), 0);
        return {
          activeClients: clients.filter((c) => c.status === 'ACTIVE').length || clients.length,
          totalClients: clients.length,
          activeCampaigns: campaigns.length,
          totalPressReleases: pressReleases.length,
          totalMediaCoverage: mediaCoverage.length,
          totalPressViews: totalViews,
          totalPressDownloads: totalDownloads,
          pendingConsultations: consultations.filter((c) => c.status === 'PENDING').length,
          newInquiries: inquiries.filter((i) => i.status === 'NEW').length,
          estimatedEarnedMediaValue: '₹48.5 Cr',
          tier1PlacementRate: '96.8%',
          nationalReachEstimate: '420M+',
        };
      } catch {
        // Fallback below
      }
    }
    return fetchJSON<any>('/api/stats', undefined, {
      activeClients: 4,
      totalClients: 4,
      activeCampaigns: 5,
      totalPressReleases: 6,
      totalMediaCoverage: 6,
      totalPressViews: 38400,
      totalPressDownloads: 1420,
      pendingConsultations: 1,
      newInquiries: 2,
      estimatedEarnedMediaValue: '₹48.5 Cr',
      tier1PlacementRate: '96.8%',
      nationalReachEstimate: '420M+',
    });
  },

  getSystemInfo: () =>
    fetchJSON<any>('/api/system/info', undefined, {
      name: 'GSRelation Strategic Communications Engine',
      version: '2.4.0-enterprise',
    }),

  // Search
  search: (query: string) =>
    fetchJSON<{
      pressReleases: PressRelease[];
      clients: Client[];
      coverage: MediaCoverage[];
      caseStudies: CaseStudy[];
      blogPosts: BlogPost[];
    }>(`/api/search?q=${encodeURIComponent(query)}`, undefined, {
      pressReleases: [],
      clients: [],
      coverage: [],
      caseStudies: [],
      blogPosts: [],
    }),

  // View / Download trackers
  viewPressRelease: (id: string) =>
    fetchJSON<{ success: boolean; views: number }>(
      `/api/press-releases/${id}/view`,
      { method: 'POST' },
      { success: true, views: 0 }
    ),
  downloadPressRelease: (id: string) =>
    fetchJSON<{ success: boolean; downloads: number }>(
      `/api/press-releases/${id}/download`,
      { method: 'POST' },
      { success: true, downloads: 0 }
    ),

  // Admin Authentication
  adminLogin: (id: string, password: string) =>
    fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password }),
    }).then(async (res) => {
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Local Express backend is not available on static hosting (GitHub Pages). Please click "Sign in with Google (Live Cloud Backend)" above.'
        );
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to authenticate');
      }
      return data as { success: boolean; token: string; user: any };
    }),

  adminVerifySession: (token: string) =>
    fetch('/api/admin/verify-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }).then(async (res) => {
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('Session invalid');
      }
      return (await res.json()) as { valid: boolean; user: any };
    }),

  adminLogout: () =>
    fetch('/api/admin/logout', {
      method: 'POST',
    }).then(async (res) => {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return res.json();
      }
      return { success: true };
    }),

  // Activity Logs
  getActivityLogs: async () => {
    if (hasFirebaseUser()) {
      const logs = await fetchAdminCollection<any>('activityLogs');
      return logs.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
    }
    return fetchJSON<any[]>('/api/activity-logs', undefined, []);
  },

  // Media Mentions Tracking (Google Search Grounded)
  getMediaMentions: (brand?: string) =>
    fetchJSON<{
      mentions: MediaMention[];
      groundingQueries?: string[];
      groundingSources?: Array<{ title: string; url: string }>;
      isLiveGrounded?: boolean;
      timestamp?: string;
    }>(brand ? `/api/media-mentions?brand=${encodeURIComponent(brand)}` : '/api/media-mentions'),

  trackMediaMentions: (payload: { brandName?: string; industry?: string; query?: string }) =>
    fetchJSON<{
      mentions: MediaMention[];
      groundingQueries?: string[];
      groundingSources?: Array<{ title: string; url: string }>;
      isLiveGrounded?: boolean;
      timestamp?: string;
      brandSearched?: string;
      status?: string;
    }>('/api/media-mentions/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Database Backup / Reset / Seed
  resetDatabase: async () => {
    if (hasFirebaseUser()) {
      const { seededCollections } = await seedInitialFirestoreData(true);
      return {
        success: true,
        message: `Synchronized Firestore dataset (${seededCollections} collections seeded).`,
      };
    }
    return fetchJSON<{ success: boolean; message: string }>('/api/backup/reset', {
      method: 'POST',
    });
  },

  // AI Moderator & Client Concierge
  chatWithConcierge: (payload: {
    messages: Array<{ role: string; content: string }>;
    message?: string;
    currentRoute?: string;
    clientContext?: any;
    mode?: 'gemini_fast' | 'chatgpt_reasoning' | 'journalist_drill';
  }) =>
    fetchJSON<{
      reply: string;
      actions?: ConciergeAction[];
      isFallback?: boolean;
      mode?: string;
      scoreCard?: {
        score: number;
        grade: string;
        metrics: Array<{ label: string; value: string }>;
      };
      timestamp?: string;
    }>('/api/ai/concierge-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};

