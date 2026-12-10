# UI/UX Audit

## 1. Scope

This audit evaluates the visible structure and interaction model of the CPE-Hub Next.js application:

- Sign-in
- Student and administrator dashboards
- Repository search/filtering
- Enrollment wizard
- Repository detail
- Source code
- Commit history
- Deployment and serial controls
- Student editing/deletion
- Faculty review
- AI assistant drawer

No design implementation was started during this audit.

## 2. Executive Summary

The application has a strong, coherent engineering theme and already presents the principal thesis workflows. Its visual direction is dark, technical, repository-oriented, and appropriate for the project domain.

The primary UX risks are maintainability and interaction quality rather than missing screens:

- `page.tsx` combines every application view and nearly every data operation.
- Visual values are repeated directly in JSX instead of tokens/components.
- The interface uses very small 10-12px text in many places.
- Several icon-only actions lack visible accessible labels.
- Interactive repository cards are also clickable containers with nested buttons.
- Loading, success, error, and empty states are inconsistent.
- The top navigation can become crowded on small screens.
- No responsive navigation pattern has been established.
- There is no stable design system or shared component behavior.

## 3. Information Architecture

### Sign-in

The login card is clear and appropriately focused. It includes:

- Institutional email
- Password
- Sign-in action
- Demo account quick-fill controls

Demo account controls should be clearly marked as demo-only and excluded from production builds.

### Dashboard

The dashboard hierarchy is generally successful:

1. Page heading and role context
2. Four summary metrics
3. Repository search/filter surface
4. Repository list
5. Student activity heatmap

The repository list is the correct primary focus. Metrics are useful but secondary.

### Enrollment

The three-step enrollment wizard has clear numbering and back/next actions. The flow is understandable:

1. Project details
2. Source attachment
3. Review and push

### Repository detail

Repository detail has strong domain context: name, platform, status, owner, remarks, and Gitea link. The tab system separates:

- Source code
- Commits
- Deploy/serial
- Edit or evaluation

This is a useful model, but labels and button styles should become semantic shared components.

## 4. Navigation Audit

### Strengths

- Sticky top bar provides persistent role/workspace context.
- Dashboard, enrollment, and repository detail views are discoverable.
- Repository tabs make implementation features easy to locate.
- Back navigation is available in detail and enrollment views.

### Issues

- The header combines brand, AI trigger, main navigation, user identity, and logout in limited horizontal space.
- Mobile behavior is not intentionally defined for header navigation.
- AI sidebar toggle and close controls use both icon and text inconsistently.
- The repository row is entirely clickable, while also containing a separate button.
- Browser back/refresh does not represent application view state because no route structure exists.
- Deep links to repositories or tabs are unavailable.

## 5. Visual Hierarchy

### Strengths

- Headings establish the current role and view.
- Status badges are consistently used for project state.
- Code surfaces use a recognizable monospaced treatment.
- Summary cards make operational status visible.
- The danger zone is visually distinct.

### Issues

- High contrast dark surfaces rely heavily on repeated hex values.
- Page, card, and section spacing is not systematically defined.
- Many labels and metadata values are too small for sustained desktop use.
- The repository card density may be high for novice users.
- Some text hierarchy relies on font size/opacity without meaningful semantic structure.
- Indigo is used for both primary actions and decoration; this can weaken action hierarchy.

## 6. Component Consistency

There are repeated implementations of:

- Buttons
- Inputs
- Textareas
- Selects
- Cards
- Badges
- Section headers
- Empty states
- Console surfaces

These implementations vary by surface and lack shared defaults for:

- Height
- Border radius
- Border state
- Focus ring
- Disabled state
- Error state
- Loading state
- Icon size
- Touch target

## 7. Responsive Design

The interface has partial responsive utilities, but behavior is improvised:

- Summary cards switch from two to four columns.
- Repository rows switch between stacked and horizontal layouts.
- Some toolbar controls wrap.
- The AI sidebar occupies 320-384px.
- The header and navigation do not have a designed compact state.
- Repository metadata has multiple inline separators that may wrap poorly.
- Commit rows do not have an explicit mobile layout.
- The heatmap requires horizontal scrolling.

## 8. Accessibility

### Positive findings

- Most forms use visible labels.
- The COM port select has an explicit `aria-label`.
- Link behavior includes `target="_blank"` and `rel="noopener noreferrer"`.
- Required fields are used in key student forms.
- Focus classes exist on some inputs and buttons.

### Critical gaps

1. Interactive repository cards use `div onClick` instead of an accessible list/link/button pattern.
2. Several icon-only controls use `title` but do not expose clear visible text or stable accessible names.
3. Status and result changes are not announced through a live region.
4. Toasts do not use `role="status"` or `aria-live`.
5. AI typing and async deployment states need accessible announcements.
6. Tab controls lack `role="tablist"`, `role="tab"`, `aria-selected`, and keyboard arrow behavior.
7. Loading and disabled states are inconsistent.
8. Focus styles vary and are absent on some interactive elements.
9. Color is used to communicate status without always exposing a text label; the status badge does have text, but some operational states rely on border/color.
10. The dark scheme needs a contrast audit for slate text, borders, and placeholder content.
11. Modal/dialog behavior is absent, even in confirmation flows.
12. Source code and terminal output need screen-reader-safe semantics and navigation.

## 9. Loading, Empty, and Error States

### Loading

The hardware scan button is visibly spinning and compile/upload buttons change text. Login, project create/update/delete/review, and data refresh do not have strong loading states.

The AI assistant has a text typing indicator but can be improved with an accessible status.

### Empty

The repository list has a generic "No matching repositories found." message. Commit history and activity data do not have purpose-built empty states.

### Error

Login and hardware operations have the strongest error surfaces. Project CRUD actions generally do not check HTTP status or present backend error details. Failed mutation actions can appear successful.

### Feedback

The toast pattern is useful, but:

- It has no live-region semantics
- It uses only a success-style icon
- It does not support destructive or warning variants consistently
- Timeout cleanup is not explicitly managed

## 10. Key UI Screens

### Login

**Good**

- Focused card
- Clear account type controls
- Visible validation and backend connection message

**Improve**

- Replace demo credentials UI for production
- Add password visibility control
- Add loading state
- Improve label and error associations
- Use institutional branding consistently

### Dashboard

**Good**

- Metrics and repository list are easy to locate
- Search, platform, and role filtering are central

**Improve**

- Make the repository list a semantic list/table
- Add sorting
- Add skeleton or inline loading state
- Add actionable empty states
- Improve compact metadata layout

### Enrollment

**Good**

- Three-step wizard
- Clear source upload and review

**Improve**

- Step validation and progress semantics
- Required-field inline feedback
- File upload drag/drop and file metadata
- Review summary
- Mutation loading and duplicate-submit prevention

### Repository Detail

**Good**

- Rich repository context
- Useful tabs
- Gitea and hardware affordances

**Improve**

- Make tabs semantically accessible
- Move nested interactions from cards
- Standardize content region spacing
- Improve source code toolbar

### Deploy

**Good**

- Gitea clone command
- COM port scan
- Compile and upload controls
- Terminal-like console

**Improve**

- Disable or explain Docker targets clearly
- Separate hardware availability and operation states
- Add copy success feedback
- Improve terminal output semantics
- Preserve logs predictably with limits

### Edit/Delete

**Good**

- Explicit destructive confirmation
- File replacement affordance

**Improve**

- Prevent accidental changes
- Add unsaved-change state
- Validate repository name and filename
- Use a proper confirmation dialog
- Separate edit and delete into clearer panels

## 11. Design Consistency Findings

- The interface is already consistently dark, but the dark variables are repeated in dozens of values.
- Emerald is status-oriented for approval and success, but also used for code text.
- Indigo is used for both primary actions and ambient AI features.
- Corners vary across cards, buttons, badges, and inputs.
- Borders vary between low-contrast slate and semitransparent success/danger states.
- Shadows are limited and inconsistent, with occasional glow effects.
- The AI sidebar is more decorative than the rest of the application and can be visually separated as a distinct panel or presented in a neutral style.

## 12. Recommended UI Strategy

The recommended direction is to strengthen the existing engineering aesthetic rather than restyle it:

1. Establish semantic color tokens and component primitives.
2. Increase key body text and metadata readability.
3. Preserve the dark, repository-oriented visual identity.
4. Remove decorative gradients/glows and replace with flat surfaces.
5. Standardize card, control, button, tab, badge, and status behavior.
6. Introduce stable top navigation and routes.
7. Improve mobile navigation and toolbar layout.
8. Make asynchronous states and form errors explicit.
9. Implement keyboard and screen-reader behavior.
10. Refactor the oversized view as a set of route-level pages/components.
