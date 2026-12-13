/**
 * Post topics (hashtags): one definition for the composer, the feed and the topic links.
 * The rules mirror Laravel's App\Helpers\PostTopics, which enforces them.
 */
export const MAX_TOPICS = 5;
export const MAX_TOPIC_LENGTH = 50;

export interface TopicGroup { label: string; topics: string[]; }

/** suggested professional topics, shown in the composer before the person types */
export const SUGGESTED_TOPICS: TopicGroup[] = [
  { label: 'Career & Employment', topics: ['CareerDevelopment', 'JobOpportunities', 'Hiring', 'ProfessionalGrowth', 'Workplace'] },
  { label: 'Business & Entrepreneurship', topics: ['Entrepreneurship', 'BusinessGrowth', 'Leadership', 'Innovation', 'SmallBusiness'] },
  { label: 'Technology & Industry', topics: ['Technology', 'SoftwareDevelopment', 'ArtificialIntelligence', 'DigitalTransformation', 'ITProfessionals'] },
  { label: 'Professional Networking', topics: ['Networking', 'KnowledgeSharing', 'IndustryInsights', 'ProfessionalCommunity', 'Collaboration'] },
];

/**
 * "#career development" -> "CareerDevelopment"; '' when nothing valid is left.
 * Letters, numbers and "_" only, at least one letter, at most 50 characters.
 */
export function normalizeTopic(raw: string): string {
  const words = String(raw ?? '').trim().replace(/^#+/, '').split(/[\s-]+/).filter(Boolean);
  const joined = words.length > 1
    ? words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('')
    : (words[0] ?? '');
  const topic = joined.replace(/[^\p{L}\p{N}_]/gu, '');
  if (!topic || topic.length > MAX_TOPIC_LENGTH || !/\p{L}/u.test(topic)) { return ''; }
  return topic;
}

/** same topic whatever the case ("#Hiring" = "#hiring") */
export function sameTopic(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** the in-app address that lists posts about a topic: the home feed, filtered */
export function topicLink(): any[] | null {
  const role = sessionStorage.getItem('role');
  return role ? ['/' + role, 'home'] : null;
}
