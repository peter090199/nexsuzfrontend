import { Injectable, Inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { PublicJobDetail } from './public-jobs.service';

/**
 * Page title, description, Open Graph / Twitter tags, canonical link and schema.org JobPosting data for one public
 * job page. Everything set here is removed again by reset(), so other pages keep the site defaults.
 */
@Injectable({ providedIn: 'root' })
export class JobSeoService {
  private readonly LD_ID = 'nx-jobposting-ld';
  private defaultTitle: string | null = null;
  private defaultDescription: string | null = null;
  private readonly tags = ['og:title', 'og:description', 'og:type', 'og:url', 'og:image', 'og:site_name',
    'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'];

  constructor(private title: Title, private meta: Meta, @Inject(DOCUMENT) private doc: Document) { }

  apply(job: PublicJobDetail, canonicalUrl: string): void {
    if (this.defaultTitle === null) {
      this.defaultTitle = this.title.getTitle();
      this.defaultDescription = this.meta.getTag('name="description"')?.content ?? null;
    }

    const company = job.company || 'Nexsuz';
    const where = job.location ? ` in ${job.location}` : '';
    const pageTitle = `${job.job_name} - ${company}${where} | Nexsuz Jobs`;
    const description = this.summary(job);

    this.title.setTitle(pageTitle);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: `${job.job_name} at ${company}` });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
    this.meta.updateTag({ property: 'og:site_name', content: 'Nexsuz' });
    if (job.job_image) { this.meta.updateTag({ property: 'og:image', content: job.job_image }); }
    this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
    this.meta.updateTag({ name: 'twitter:title', content: `${job.job_name} at ${company}` });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    if (job.job_image) { this.meta.updateTag({ name: 'twitter:image', content: job.job_image }); }

    this.setCanonical(canonicalUrl);
    this.setJsonLd(this.jobPosting(job, canonicalUrl));
  }

  reset(): void {
    if (this.defaultTitle !== null) { this.title.setTitle(this.defaultTitle); }
    if (this.defaultDescription !== null) { this.meta.updateTag({ name: 'description', content: this.defaultDescription }); }
    this.tags.forEach(t => {
      this.meta.removeTag(`property="${t}"`);
      this.meta.removeTag(`name="${t}"`);
    });
    this.doc.querySelector('link[rel="canonical"][data-nx="job"]')?.remove();
    this.doc.getElementById(this.LD_ID)?.remove();
  }

  // ---------------------------------------------------------------------------------------------------------------

  /** one plain sentence or two, at most ~160 characters */
  private summary(job: PublicJobDetail): string {
    const bits = [job.company, job.location, job.employment_type, job.work_type].filter(Boolean).join(' · ');
    const body = (job.job_about || job.job_description || '').replace(/\s+/g, ' ').trim();
    const text = bits ? `${bits}. ${body}` : body;
    return text.length > 160 ? text.slice(0, 157).trimEnd() + '...' : text;
  }

  private setCanonical(url: string): void {
    let link = this.doc.querySelector('link[rel="canonical"][data-nx="job"]') as HTMLLinkElement | null;
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      link.setAttribute('data-nx', 'job');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setJsonLd(data: object): void {
    let script = this.doc.getElementById(this.LD_ID) as HTMLScriptElement | null;
    if (!script) {
      script = this.doc.createElement('script');
      script.type = 'application/ld+json';
      script.id = this.LD_ID;
      this.doc.head.appendChild(script);
    }
    // "<" is escaped so job text can never close the script element
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  }

  /** schema.org JobPosting from what the advert really says; fields the job does not give are left out */
  private jobPosting(job: PublicJobDetail, url: string): object {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const section = (h: string, t: string | null) => t ? `<h3>${esc(h)}</h3><p>${esc(t).replace(/\r?\n/g, '<br>')}</p>` : '';
    const description = [
      section('About the job', job.job_about),
      section('Responsibilities', job.job_description),
      section('Qualifications', job.qualification),
      section('Preferred qualifications', job.preferred_qualifications),
      section('Benefits', job.benefits),
    ].join('') || esc(job.job_name);

    const ld: any = {
      '@context': 'https://schema.org/',
      '@type': 'JobPosting',
      title: job.job_name,
      description,
      url,
      identifier: { '@type': 'PropertyValue', name: job.company || 'Nexsuz', value: job.transNo },
      hiringOrganization: { '@type': 'Organization', name: job.company || 'Nexsuz', ...(job.job_image ? { logo: job.job_image } : {}) },
    };
    if (job.created_at) { ld.datePosted = job.created_at.slice(0, 10); }
    if (job.application_deadline) { ld.validThrough = `${job.application_deadline}T23:59:59`; }

    const type = this.employmentType(job.employment_type);
    if (type) { ld.employmentType = type; }
    if (job.location) {
      ld.jobLocation = { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.location } };
    }
    if (/remote|home/i.test(job.work_type || '')) { ld.jobLocationType = 'TELECOMMUTE'; }
    if (job.vacancies) { ld.totalJobOpenings = job.vacancies; }
    if (job.required_skills?.length) { ld.skills = job.required_skills.join(', '); }
    if (job.education) { ld.educationRequirements = job.education; }
    if (job.experience_level) { ld.experienceRequirements = job.experience_level; }

    if ((job.min_salary != null || job.max_salary != null) && job.currency) {
      ld.baseSalary = {
        '@type': 'MonetaryAmount',
        currency: job.currency,
        value: {
          '@type': 'QuantitativeValue',
          ...(job.min_salary != null ? { minValue: job.min_salary } : {}),
          ...(job.max_salary != null ? { maxValue: job.max_salary } : {}),
          unitText: this.salaryUnit(job.salary_period),
        },
      };
    }
    return ld;
  }

  private employmentType(t: string | null): string | null {
    const s = (t || '').toLowerCase();
    if (!s) { return null; }
    if (s.includes('full')) { return 'FULL_TIME'; }
    if (s.includes('part')) { return 'PART_TIME'; }
    if (s.includes('contract') || s.includes('freelance')) { return 'CONTRACTOR'; }
    if (s.includes('temp')) { return 'TEMPORARY'; }
    if (s.includes('intern')) { return 'INTERN'; }
    return 'OTHER';
  }

  private salaryUnit(p: string | null): string {
    const s = (p || '').toLowerCase();
    if (s.startsWith('hour')) { return 'HOUR'; }
    if (s.startsWith('day') || s.startsWith('dai')) { return 'DAY'; }
    if (s.startsWith('week')) { return 'WEEK'; }
    if (s.startsWith('year') || s.startsWith('ann')) { return 'YEAR'; }
    return 'MONTH';
  }
}
