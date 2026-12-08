/**
 * The in-app link to a person's profile, the same rule the rest of the app uses:
 * job seekers (DEF-USERS) open /<my role>/profile/<code>, everyone else /<my role>/client_profile/<code>.
 * Null when the author's code is unknown or nobody is signed in (no link is drawn).
 */
export function profileLink(code: any, roleCode?: string | null): any[] | null {
  const me = sessionStorage.getItem('role');
  if (!me || code === null || code === undefined || code === '') { return null; }
  return ['/' + me, roleCode === 'DEF-USERS' ? 'profile' : 'client_profile', code];
}
