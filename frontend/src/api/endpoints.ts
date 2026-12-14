import { apiRequest } from './client';
import type {
  AdminOverview,
  AdminUser,
  AnalyticsTrendsResponse,
  AvailabilityStatus,
  ChatMessage,
  CheckoutResponse,
  ClientDashboard,
  Contract,
  ContractAnalytics,
  ContractStatus,
  Dispute,
  DisputeStatus,
  FileAttachment,
  FileDownloadOut,
  FileResourceType,
  FreelancerDashboard,
  FreelancerProfile,
  InvitationStatus,
  InvoiceOut,
  Job,
  JobInvitation,
  JobStatus,
  Milestone,
  MilestoneStatus,
  NotificationChannel,
  NotificationEvent,
  NotificationPreference,
  Page,
  PaymentRecord,
  PerformanceAnalytics,
  Proposal,
  ProposalStatus,
  RateType,
  Review,
  SavedJob,
  Skill,
  SkillAnalyticsItem,
  TokenResponse,
  UserOut,
  UserRole,
} from '../types/api';

export const authApi = {
  register: (payload: {
    email: string;
    password: string;
    full_name?: string;
    role: UserRole;
  }) => apiRequest<TokenResponse>('/Register', { method: 'POST', body: payload, auth: false }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<TokenResponse>('/Login', { method: 'POST', body: payload, auth: false }),

  logout: () => apiRequest<void>('/Logout', { method: 'POST' }),
};

export const userApi = {
  getMe: () => apiRequest<UserOut>('/Account_Info'),
  updateMe: (full_name: string) =>
    apiRequest<UserOut>('/Update_Profile', { method: 'PATCH', body: { full_name } }),
  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<UserOut>('/Upload_Pic', { method: 'POST', formData });
  },
  deleteMe: () => apiRequest<void>('/Delete_Account', { method: 'DELETE' }),
};

export const skillsApi = {
  list: () => apiRequest<Skill[]>('/List_skills', { auth: false }),
  create: (name: string) => apiRequest<Skill>('/Create_Skill', { method: 'POST', body: { name } }),
};

export const profileApi = {
  getMine: () => apiRequest<FreelancerProfile>('/freelancer_profile'),
  create: (payload: {
    headline?: string;
    bio?: string;
    hourly_rate?: number;
    skill_ids: string[];
    experience_years?: number;
    availability?: AvailabilityStatus;
  }) => apiRequest<FreelancerProfile>('/Create_freelancer_profile', { method: 'POST', body: payload }),
  update: (payload: {
    headline?: string;
    bio?: string;
    hourly_rate?: number;
    skill_ids?: string[];
    experience_years?: number;
    availability?: AvailabilityStatus;
  }) => apiRequest<FreelancerProfile>('/Update_freelancer_profile', { method: 'PATCH', body: payload }),
  search: (params?: {
    keyword?: string;
    skill_id?: string;
    availability?: AvailabilityStatus;
    page?: number;
    page_size?: number;
  }) =>
    apiRequest<Page<FreelancerProfile>>('/search_freelancer_profiles', {
      query: params,
      auth: false,
    }),
};

export const jobsApi = {
  search: (params?: {
    mine?: boolean;
    keyword?: string;
    skill_id?: string;
    status?: JobStatus;
    min_budget?: number;
    max_budget?: number;
    sort_by?: 'created_at' | 'budget_min' | 'budget_max';
    sort_dir?: 'asc' | 'desc';
    page?: number;
    page_size?: number;
  }) => apiRequest<Page<Job>>('/Search_job', { query: params }),

  create: (payload: {
    title: string;
    description: string;
    rate_type: RateType;
    budget_min: number;
    budget_max: number;
    skill_ids: string[];
  }) => apiRequest<Job>('/Create_job', { method: 'POST', body: payload }),

  update: (
    job_id: string,
    payload: Partial<{
      title: string;
      description: string;
      rate_type: RateType;
      budget_min: number;
      budget_max: number;
      skill_ids: string[];
    }>
  ) => apiRequest<Job>('/Update_job', { method: 'PATCH', query: { job_id }, body: payload }),

  changeStatus: (job_id: string, status: JobStatus) =>
    apiRequest<Job>('/job_status', { method: 'PATCH', query: { job_id }, body: { status } }),

  delete: (job_id: string) =>
    apiRequest<void>('/Delete_job', { method: 'DELETE', query: { job_id } }),
};

export const proposalsApi = {
  submit: (
    job_id: string,
    payload: { cover_letter: string; bid_amount: number; estimated_duration_days: number }
  ) => apiRequest<Proposal>('/Submit_proposal', { method: 'POST', query: { job_id }, body: payload }),

  listMine: (page = 1, page_size = 20) =>
    apiRequest<Page<Proposal>>('/List_proposals', { query: { page, page_size } }),

  listReceivedForJob: (job_id: string, page = 1, page_size = 20) =>
    apiRequest<Page<Proposal>>('/received_proposals', { query: { job_id, page, page_size } }),

  accept: (proposal_id: string) =>
    apiRequest<Contract>('/Accept_proposal', { method: 'POST', query: { proposal_id } }),

  updateStatus: (proposal_id: string, status: ProposalStatus) =>
    apiRequest<Proposal>('/Status_Update', {
      method: 'PATCH',
      query: { proposal_id },
      body: { status },
    }),

  delete: (proposal_id: string) =>
    apiRequest<void>('/Delete_proposal', { method: 'DELETE', query: { proposal_id } }),
};

export const contractsApi = {
  listMine: (page = 1, page_size = 20) =>
    apiRequest<Page<Contract>>('/List_contracts', { query: { page, page_size } }),

  updateStatus: (contract_id: string, status: ContractStatus) =>
    apiRequest<Contract>('/Contract_Status', {
      method: 'PATCH',
      query: { contract_id },
      body: { status },
    }),

  delete: (contract_id: string) =>
    apiRequest<void>('/delete_contract', { method: 'DELETE', query: { contract_id } }),
};

export const milestonesApi = {
  list: (contract_id: string) =>
    apiRequest<Milestone[]>('/List_milestones', { query: { contract_id } }),

  create: (
    contract_id: string,
    payload: { title: string; description?: string; amount: number; due_date?: string }
  ) => apiRequest<Milestone>('/Add_milestone', { method: 'POST', query: { contract_id }, body: payload }),

  updateStatus: (milestone_id: string, status: MilestoneStatus) =>
    apiRequest<Milestone>('/Milestone_Status', {
      method: 'PATCH',
      query: { milestone_id },
      body: { status },
    }),

  submitDeliverable: (milestone_id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<Milestone>('/Submit_deliverable_file', {
      method: 'POST',
      query: { milestone_id },
      formData,
    });
  },

  delete: (milestone_id: string) =>
    apiRequest<void>('/Delete_milestone', { method: 'DELETE', query: { milestone_id } }),
};

export const paymentsApi = {
  createCheckout: (milestone_id: string) =>
    apiRequest<CheckoutResponse>('/payments/checkout', {
      method: 'POST',
      body: { milestone_id },
    }),
  history: () => apiRequest<PaymentRecord[]>('/payments/history'),
  refund: (payment_id: string) =>
    apiRequest<PaymentRecord>(`/payments/${payment_id}/refund`, { method: 'POST' }),
  invoice: (payment_id: string) => apiRequest<InvoiceOut>(`/payments/${payment_id}/invoice`),
};

export const reviewsApi = {
  create: (contract_id: string, payload: { rating: number; comment?: string }) =>
    apiRequest<Review>('/Post_Reviews', { method: 'POST', query: { contract_id }, body: payload }),

  listForUser: (user_id: string, page = 1, page_size = 20) =>
    apiRequest<Page<Review>>('/List_reviews', { query: { user_id, page, page_size }, auth: false }),
};

export const filesApi = {
  listMine: () => apiRequest<FileAttachment[]>('/List_files'),

  upload: (resource_type: FileResourceType, resource_id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<FileAttachment>('/Upload_file', {
      method: 'POST',
      query: { resource_type, resource_id },
      formData,
    });
  },

  getDownloadUrl: (file_id: string) =>
    apiRequest<FileDownloadOut>('/Download_file', { query: { file_id } }),

  delete: (file_id: string) =>
    apiRequest<void>('/Delete_file', { method: 'DELETE', query: { file_id } }),
};

export const notificationsApi = {
  list: (page = 1, page_size = 20) =>
    apiRequest<Page<NotificationEvent>>('/api/notifications', { query: { page, page_size } }),

  getPreferences: () => apiRequest<NotificationPreference[]>('/api/notifications/preferences'),

  updatePreferences: (
    preferences: Array<{ category: string; channel: NotificationChannel; enabled: boolean }>
  ) =>
    apiRequest<NotificationPreference[]>('/api/notifications/preferences', {
      method: 'PATCH',
      body: { preferences },
    }),
};

export const analyticsApi = {
  dashboard: () => apiRequest<ClientDashboard | FreelancerDashboard>('/analytics/dashboard'),
  performance: () => apiRequest<PerformanceAnalytics>('/analytics/performance'),
  contracts: () => apiRequest<ContractAnalytics>('/analytics/contracts'),
  skills: () => apiRequest<{ skills: SkillAnalyticsItem[] }>('/analytics/skills'),
  trends: (from_date: string, to_date: string, period: 'day' | 'week' | 'month' = 'month') =>
    apiRequest<AnalyticsTrendsResponse>('/analytics/trends', {
      query: { from_date, to_date, period },
    }),
};

export const chatApi = {
  listMessages: (contract_id: string) =>
    apiRequest<ChatMessage[]>(`/api/chat/contracts/${contract_id}/messages`),
  sendMessage: (contract_id: string, content: string) =>
    apiRequest<ChatMessage>(`/api/chat/contracts/${contract_id}/messages`, {
      method: 'POST',
      body: { content },
    }),
  unreadCount: () => apiRequest<{ unread_count: number }>('/api/chat/unread-count'),
};

export const disputesApi = {
  list: () => apiRequest<Dispute[]>('/api/disputes'),
  create: (payload: {
    contract_id: string;
    milestone_id?: string;
    reason: string;
    evidence_url?: string;
  }) => apiRequest<Dispute>('/api/disputes', { method: 'POST', body: payload }),
  resolve: (dispute_id: string, status: DisputeStatus, resolution_note: string) =>
    apiRequest<Dispute>(`/api/disputes/${dispute_id}/resolve`, {
      method: 'PATCH',
      body: { status, resolution_note },
    }),
};

export const engagementApi = {
  listSavedJobs: () => apiRequest<SavedJob[]>('/api/saved-jobs'),
  saveJob: (job_id: string) => apiRequest<SavedJob>(`/api/saved-jobs/${job_id}`, { method: 'POST' }),
  unsaveJob: (job_id: string) => apiRequest<void>(`/api/saved-jobs/${job_id}`, { method: 'DELETE' }),
  listInvitations: () => apiRequest<JobInvitation[]>('/api/invitations'),
  sendInvitation: (payload: { job_id: string; freelancer_id: string; message?: string }) =>
    apiRequest<JobInvitation>('/api/invitations', { method: 'POST', body: payload }),
  respondInvitation: (invitation_id: string, status: InvitationStatus) =>
    apiRequest<JobInvitation>(`/api/invitations/${invitation_id}`, {
      method: 'PATCH',
      body: { status },
    }),
};

export const adminApi = {
  overview: () => apiRequest<AdminOverview>('/api/admin/overview'),
  listUsers: () => apiRequest<AdminUser[]>('/api/admin/users'),
  suspendUser: (user_id: string, is_suspended: boolean) =>
    apiRequest<AdminUser>(`/api/admin/users/${user_id}/suspend`, {
      method: 'PATCH',
      body: { is_suspended },
    }),
};
