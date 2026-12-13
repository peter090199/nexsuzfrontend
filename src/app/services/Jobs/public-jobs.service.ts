import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { _url } from 'src/global-variables';

/** What a visitor can filter the public job board by (all optional). */
export interface PublicJobQuery {
  q?: string;
  location?: string;
  employment_type?: string;
  work_type?: string;
  experience_level?: string;
  min_salary?: number | null;
  posted?: number | null;
  page?: number;
  per_page?: number;
}

/** One card on the job board (GET public/jobs). */
export interface PublicJobCard {
  job_id: number;
  transNo: string;
  slug: string;
  job_name: string;
  job_position: string | null;
  company: string | null;
  job_image: string | null;
  location: string | null;
  work_type: string | null;
  employment_type: string | null;
  experience_level: string | null;
  currency: string | null;
  min_salary: number | null;
  max_salary: number | null;
  salary_period: string | null;
  application_deadline: string | null;
  created_at: string | null;
}

/** The full public advert (GET public/jobs/{slug}). Never carries the poster's account or screening settings. */
export interface PublicJobDetail extends PublicJobCard {
  education: string | null;
  vacancies: number | null;
  job_about: string | null;
  job_description: string | null;
  qualification: string | null;
  preferred_qualifications: string | null;
  required_skills: string[];
  benefits: string | null;
  allow_cv: boolean;
  updated_at: string | null;
  accepting_applications: boolean;
  closed_reason: string | null;
  questions_count: number;
  company_info: { name: string | null; logo: string | null; location: string | null; open_jobs: number; key: string | null };
}

/** A recruiter's public company page (GET public/recruiters/{key}). Business information only, no contact details. */
export interface PublicRecruiter {
  key: string;
  name: string;
  logo: string | null;
  industry: string | null;
  website: string | null;
  about: string | null;
  location: string | null;
  open_jobs: number;
  jobs: PublicJobCard[];
  /** only when the recruiter opened their profile to logged-out visitors */
  recruiter: { name: string; profile_code: string } | null;
}

export interface PublicJobPageMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  has_more: boolean;
}

export interface PublicJobFilters {
  employment_type: string[];
  work_type: string[];
  experience_level: string[];
}

/**
 * The public job board. No token is sent: these endpoints are open to everyone and return only published,
 * still-open jobs (the API enforces that, not this service).
 */
@Injectable({ providedIn: 'root' })
export class PublicJobsService {
  constructor(private http: HttpClient) { }

  /** one page of the board; `filters` is only sent with page 1 */
  list(query: PublicJobQuery = {}): Observable<{ success: boolean; data: any; meta?: PublicJobPageMeta; filters: PublicJobFilters | null }> {
    let params = new HttpParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v).trim() !== '') { params = params.set(k, String(v).trim()); }
    });
    return this.http.get<any>(`${_url}public/jobs`, { params });
  }

  detail(slug: string): Observable<{ success: boolean; data: PublicJobDetail; related: PublicJobCard[] }> {
    return this.http.get<any>(`${_url}public/jobs/${encodeURIComponent(slug)}`);
  }

  recruiter(key: string): Observable<{ success: boolean; data: PublicRecruiter }> {
    return this.http.get<any>(`${_url}public/recruiters/${encodeURIComponent(key)}`);
  }

  /** "₱20,000 - ₱30,000 / Monthly", or null when the job gives no salary */
  static salary(job: Pick<PublicJobCard, 'currency' | 'min_salary' | 'max_salary' | 'salary_period'>): string | null {
    const min = job.min_salary, max = job.max_salary;
    if ((min === null || min === undefined) && (max === null || max === undefined)) { return null; }
    const symbols: Record<string, string> = { PHP: '₱', USD: '$', EUR: '€', GBP: '£', JPY: '¥' };
    const sym = job.currency ? (symbols[job.currency] ?? job.currency + ' ') : '';
    const fmt = (n: number) => sym + Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
    const range = min != null && max != null && Number(min) !== Number(max) ? `${fmt(min)} - ${fmt(max)}`
      : fmt((min ?? max) as number);
    return job.salary_period ? `${range} / ${job.salary_period}` : range;
  }

  /** "Today", "3 days ago", "30+ days ago" */
  static postedAgo(date: string | null): string {
    if (!date) { return ''; }
    const then = new Date(date.replace(' ', 'T'));
    if (isNaN(then.getTime())) { return ''; }
    const days = Math.floor((Date.now() - then.getTime()) / 86400000);
    if (days <= 0) { return 'Today'; }
    if (days === 1) { return '1 day ago'; }
    return days > 30 ? '30+ days ago' : `${days} days ago`;
  }
}
