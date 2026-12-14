export type UserRole = 'CLIENT' | 'FREELANCER' | 'ADMIN';
export type RateType = 'FIXED' | 'HOURLY';
export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type ProposalStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
export type ContractStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type MilestoneStatus = 'PENDING' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
export type AvailabilityStatus = 'AVAILABLE' | 'BUSY' | 'NOT_AVAILABLE';
export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED_CLIENT' | 'RESOLVED_FREELANCER' | 'DISMISSED';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type FileResourceType = 'PROFILE' | 'JOB' | 'PROPOSAL' | 'CONTRACT' | 'MILESTONE';
export type NotificationChannel = 'EMAIL' | 'SMS';
export type DeliveryStatus = 'PENDING' | 'SENT' | 'FAILED';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  full_name: string | null;
}

export interface UserOut extends AuthUser {
  avatar_url: string | null;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface Skill {
  id: string;
  name: string;
}

export interface FreelancerProfile {
  id: string;
  user_id: string;
  headline: string | null;
  bio: string | null;
  hourly_rate: number | null;
  experience_years: number | null;
  availability: AvailabilityStatus;
  skills: Skill[];
  created_at: string;
  updated_at: string;
}

export interface Job {
  id: string;
  client_id: string;
  title: string;
  description: string;
  rate_type: RateType;
  budget_min: number;
  budget_max: number;
  status: JobStatus;
  skills: Skill[];
  created_at: string;
  updated_at: string;
}

export interface Proposal {
  id: string;
  job_id: string;
  freelancer_id: string;
  cover_letter: string;
  bid_amount: number;
  estimated_duration_days: number;
  status: ProposalStatus;
  created_at: string;
  updated_at: string;
}

export interface Contract {
  id: string;
  job_id: string;
  proposal_id: string;
  client_id: string;
  freelancer_id: string;
  agreed_amount: number;
  status: ContractStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface Milestone {
  id: string;
  contract_id: string;
  title: string;
  description: string | null;
  amount: number;
  due_date: string | null;
  status: MilestoneStatus;
  deliverable_url: string | null;
  is_complete: boolean;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  contract_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface FileAttachment {
  id: string;
  owner_id: string;
  resource_type: FileResourceType;
  resource_id: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  size: number;
  status: string;
  created_at: string;
}

export interface FileDownloadOut {
  file_id: string;
  filename: string;
  mime_type: string;
  expires_in: number;
  download_url: string;
}

export interface CheckoutResponse {
  payment_id: string;
  checkout_url: string;
  status: PaymentStatus;
}

export interface NotificationDelivery {
  channel: NotificationChannel;
  status: DeliveryStatus;
  destination_masked: string | null;
  attempt_count: number;
  last_error: string | null;
  last_attempt_at: string | null;
  sent_at: string | null;
}

export interface NotificationEvent {
  id: string;
  event_type: string;
  category: string;
  payload: Record<string, unknown>;
  created_at: string;
  deliveries: NotificationDelivery[];
}

export interface NotificationPreference {
  category: string;
  channel: NotificationChannel;
  enabled: boolean;
  mandatory: boolean;
}

export interface ClientDashboard {
  role: 'CLIENT';
  jobs_posted: number;
  published_jobs: number;
  closed_jobs: number;
  job_publication_rate: number;
  proposals_received: number;
  accepted_proposals: number;
  proposal_acceptance_rate: number;
  average_proposals_per_job: number;
  contracts: number;
  completed_contracts: number;
  contract_completion_rate: number;
  average_review_rating: number | null;
  completed_contract_value: number;
}

export interface FreelancerDashboard {
  role: 'FREELANCER';
  proposals_submitted: number;
  accepted_proposals: number;
  rejected_proposals: number;
  proposal_success_rate: number;
  contracts_won: number;
  completed_contracts: number;
  contract_completion_rate: number;
  average_rating: number | null;
  completed_contract_value: number;
}

export interface PerformanceAnalytics {
  role: string;
  average_job_to_first_proposal_hours: number | null;
  average_proposal_to_contract_completion_hours: number | null;
  milestone_approval_rate: number;
  milestone_rejection_rate: number;
  milestone_overdue_rate: number;
  average_milestone_approval_hours: number | null;
}

export interface ContractAnalytics {
  active_contracts: number;
  completed_contracts: number;
  cancelled_contracts: number;
  contract_completion_rate: number;
  completed_contract_value: number;
  milestones_total: number;
  milestones_submitted: number;
  milestones_approved: number;
  milestones_rejected: number;
  milestones_overdue: number;
  milestone_approval_rate: number;
  milestone_rejection_rate: number;
  milestone_overdue_rate: number;
}

export interface SkillAnalyticsItem {
  skill: string;
  job_count: number;
  proposal_count: number;
  accepted_proposals: number;
  contract_count: number;
}

export interface TrendItem {
  period: string;
  jobs: number;
  proposals: number;
  contracts: number;
}

export interface AnalyticsTrendsResponse {
  period: string;
  from_date: string;
  to_date: string;
  data: TrendItem[];
}

export interface ChatMessage {
  id: string;
  contract_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface Dispute {
  id: string;
  contract_id: string;
  milestone_id: string | null;
  raised_by_id: string;
  reason: string;
  evidence_url: string | null;
  status: DisputeStatus;
  resolution_note: string | null;
  resolved_by_id: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface SavedJob {
  id: string;
  user_id: string;
  job_id: string;
  created_at: string;
}

export interface JobInvitation {
  id: string;
  job_id: string;
  client_id: string;
  freelancer_id: string;
  message: string | null;
  status: InvitationStatus;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  milestone_id: string;
  client_id: string;
  freelancer_id: string;
  amount: number;
  platform_fee_amount: number;
  freelancer_payout_amount: number;
  currency: string;
  status: PaymentStatus;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  stripe_refund_id: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceOut {
  invoice_number: string;
  payment_id: string;
  milestone_id: string;
  milestone_title: string;
  client_email: string;
  freelancer_email: string;
  gross_amount: number;
  platform_fee_amount: number;
  freelancer_payout_amount: number;
  currency: string;
  status: PaymentStatus;
  issued_at: string;
}

export interface AdminOverview {
  total_users: number;
  total_clients: number;
  total_freelancers: number;
  suspended_users: number;
  total_jobs: number;
  published_jobs: number;
  total_contracts: number;
  active_contracts: number;
  completed_contracts: number;
  open_disputes: number;
  total_payment_volume: number;
  total_platform_fees: number;
}

export interface AdminUser {
  id: string;
  email: string;
  role: UserRole;
  full_name: string | null;
  is_suspended: boolean;
  created_at: string;
}
