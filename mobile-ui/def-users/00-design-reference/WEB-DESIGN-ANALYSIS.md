# NEXSUZ web design analysis (DEF-USERS)

Reviewed 2026-12-24 on the running site (`http://192.168.1.68:4200`) in a signed-in browser session.
Values marked *measured* were read from the live page; the rest come from the captures or the page's own source.

## Authentication
- The project owner signed in personally in a separate browser window. No password was seen, stored or written down.
- After sign-in the session opened `/DEF-USERS/dashboard`; every DEF-USERS page below opened without a redirect.
- Read-only review: nothing was posted, sent, saved or searched.

## Pages reviewed

| ID | Page | Address | Result |
|---|---|---|---|
| WEB-001 | Login | `/signin` | Reviewed |
| WEB-002 | Home feed, menu | `/DEF-USERS/home` | Reviewed |
| WEB-003 | User profile | `/DEF-USERS/profile/:code` | Reviewed. This account's experience, education and skills cards were below the capture; their look comes from the source |
| WEB-004 | Edit profile | no page of its own | **Not a separate page.** Editing is spread over CV step 1 (`/user-cv`), the camera buttons on the profile, and Settings |
| WEB-005 | CV / Resume | `/DEF-USERS/user-cv` and its CV viewer | Reviewed |
| WEB-006 | Jobs | `/DEF-USERS/search?type=jobs` | Reviewed (`/jobs` redirects here) |
| WEB-007 | Job details | `/DEF-USERS/recommended-jobs/:id` | Reviewed |
| WEB-008 | Job applications | `/DEF-USERS/my-applications` | Reviewed |
| WEB-009 | Connections | Connections card on the profile | Reviewed empty (this account has 0 connections); filled look from the source |
| WEB-010 | People you may know | `/DEF-USERS/network` | Reviewed |
| WEB-011 | Messaging | `/DEF-USERS/message` | Reviewed (list and one already-read chat) |
| WEB-012 | Notifications | full-screen pop-up from the bell | Reviewed |
| WEB-013 | Events | no page of its own | **Not a separate page.** Events are posts in the Home feed |
| WEB-014 | Search | `/DEF-USERS/search` | Reviewed. Categories are **People** and **Jobs** only |
| WEB-015 | Account settings | `/DEF-USERS/settings` | Reviewed |

Captures: `web-screenshots/` (phone 390 px wide, desktop 1366 px). They show real account data: keep them private.
The first profile load was left out because the page had not finished loading.

## Branding
- Logo: `src/assets/images/logo.png`, a white striped "N". It needs a coloured background. Wordmark: **NEXSUZ**, bold, widely letter-spaced.
- Brand gradient: teal to blue, left to right, on the login page and the side menu (about `#0CB59C` to `#1F6FC4` in the menu; the login page moves slowly between teal and indigo blue).
- Other gradients: `#0A66C2 > #7A5AF8` (person cards, active tab line), `#003A75 > #0A66C2 > #16A7D8` (CV header), `#0A66C2 > #70B5F9` (work-type badge), `#004182 > #0A66C2` (primary, My Applications header).

## Colours

| Use | Value |
|---|---|
| Primary blue / buttons / links | `#0A66C2` |
| Dark blue / titles | `#004182` |
| Accent light blue | `#70B5F9` |
| Soft blue (icon tiles, chips) | `#EAF3FC` |
| Page background (*measured*) | `#F3F2EF` |
| Cards | `#FFFFFF` |
| Borders | `#E3E9F3` |
| Text / muted text | `#1B2A4A` / `#6B7A99` |
| Inactive tab | `#8A97B0` |
| Selected filter pill (*measured*) | `#057642` |
| Success / warning / danger | `#1B8A4B` / `#E08A00` / `#C62828` |
| Privacy tag (*measured*) | `#1B6B3D` on `#E7F6EE` |
| Job details theme on the reviewed job (*measured*) | `#0044A3` (each job template can set its own) |

## Typography
Verdana, Geneva, Tahoma, sans-serif everywhere. *Measured*: page title 16 px / 800; body 14 px; feed name 14 px / 600;
card title 18 px / 500; profile name 22 px / 400; search heading 22 px / 800; job title 16 px / 700; chips 12 to 13 px / 600;
tags 11 px / 700; tab label about 11 px / 700.

## Components (*measured* on the phone layout)
- **Top bar:** 72 px, white 86 % with blur, bottom shadow. Back arrow, page title, then search, saved jobs, notifications.
- **Bottom tab bar:** 56 px, white 92 % with blur. Dashboard, Home, Messaging, My Nexsuz, More. Active tab: blue with a short gradient line on top.
- **Side menu (More):** brand gradient, white text, groups GENERAL / HIRING / MORE, account button at the bottom.
- **Cards:** white, 1 px `#E3E9F3` border, radius 14 to 18 px, shadow `0 4px 18px rgba(0,65,130,.07)`.
- **Buttons:** solid `#0A66C2`, bold white text; pill shaped on Jobs and Profile, small radius on Connect. Outlined buttons are white with a light border.
- **Inputs:** Material outlined with a floating label; pill-shaped search and post boxes.
- **Icons:** Material Icons (filled); Font Awesome for some menu and job card icons.
- **Profile photos:** round. Large photo 104 px with a 5 px white ring. No photo: a letter on soft blue or a grey silhouette. Green dot = online.
- **Feed post:** photo, name, date, privacy tag, "..." menu, text, picture, topics, counts, then Like / Comment / Share.
- **Event card:** cover, date tile (month in red, day in dark blue), EVENT label, title, time, place or "Join online", type and category tags, "Show details".

## Screens

| Screen | Web layout and labels | What mobile needs |
|---|---|---|
| Login | Gradient page, white card: Sign in, Email, Password, Remember me, Forgot Password?, Sign up | Centred logo, large fields |
| Home | Desktop 3 columns; phone 1 column: shortcuts, announcements, Start a post (Photo, Video, Event), posts | Keep the phone order |
| Profile | Cover, photo, name, headline, location, connections, buttons, then cards | Compact cards |
| Edit profile | CV step 1 "Build Your Basic Information", camera buttons, Settings | Join them on one form |
| CV | Navy header, Personal, Skills, Languages, Professional summary, Work experience (timeline), Education; tools: Edit CV, Preview CV, Settings, Share, PDF preview, Print, PDF | Small tool row |
| Jobs | "Find your next job", People / Jobs / Filters, two fields, Find jobs, job cards with Apply Now | Tighter header |
| Job details | Coloured header, chips, Salary / Openings / Apply by, Apply and Save, folding sections, recruiter | Apply fixed at the bottom |
| Applications | Header, status counters (All, Pending, Under Review, Interview, Hired, Rejected), search, cards | Horizontal counters |
| Connections | Search, Online / Offline groups, Message, Connected | List rows |
| People you may know | Two-column cards with the reason, dismiss and Connect | Keep two columns |
| Messaging | Search, All / Unread / Online / Archived, conversations | Full-width list |
| Notifications | All / Messages / Activity, rows with a small type icon | Full screen |
| Search | People / Jobs, recent searches, results | Results visible sooner |
| Settings | Sections as a scrolling row, cards below | Grouped list |

## Found while reviewing (nothing was changed)
- The top bar said "Dashboard" on every page opened directly by its address.
- The visibility boxes in Settings show "public Public": the icon's name appears as text.
- Tab labels are slightly cut off at the bottom at 390 px.
- Work Experience has only "Date Completed": there is no start date.
