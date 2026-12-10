# CPE-Hub Design System

## 1. Purpose

This design system is the foundation for a professional, modern, engineering-focused CPE-Hub interface. It preserves the existing dark repository/workspace direction while replacing repeated inline values with a maintainable token and component system.

The system should be implemented incrementally and must preserve existing workflows and labels.

## 2. Design Principles

1. Engineering clarity over decoration
2. Dense enough for technical work, comfortable enough for sustained use
3. Semantic status colors over random accent colors
4. One primary action per view or panel
5. Consistent controls across login, CRUD, and deployment
6. Responsive behavior by design
7. Keyboard and screen-reader access as baseline requirements
8. Flat surfaces and restrained borders/shadows
9. No glassmorphism, neon effects, or unnecessary gradients

## 3. Surface and Information Architecture

### Application shell

- Full-height application frame
- Sticky top navigation
- Optional AI workspace panel
- Scrollable primary content region
- Maximum content width of 1200-1280px
- Breadcrumb or page context for repository detail

### Content hierarchy

1. Page title and context
2. Primary metrics or repository summary
3. Primary workflow surface
4. Secondary details and history

## 4. Color System

Color names should be implemented as semantic CSS custom properties, not as random Tailwind/hex combinations.

### Neutral scale

| Token | Recommended role |
|---|---|
| `--canvas` | Highest-level page background |
| `--surface-1` | App header and main panels |
| `--surface-2` | Cards and elevated controls |
| `--surface-3` | Inset code, input, or console surfaces |
| `--border-subtle` | Default separators and card borders |
| `--border-strong` | Inputs and emphasized surfaces |
| `--text-primary` | Titles and primary values |
| `--text-secondary` | Supporting text |
| `--text-muted` | Metadata and disabled copy |
| `--text-inverse` | Text on strong action surfaces |

### Suggested neutral values

- Canvas: `#0B0F19`
- Surface 1: `#111623`
- Surface 2: `#161D2D`
- Surface 3: `#070A12`
- Subtle border: `#283244`
- Strong border: `#3B465B`
- Primary text: `#F8FAFC`
- Secondary text: `#CBD5E1`
- Muted text: `#94A3B8`

These values preserve the existing visual identity. Final contrast should be verified with accessibility tooling.

### Brand and action

| Token | Role |
|---|---|
| `--accent` | Primary actions and active navigation |
| `--accent-hover` | Primary hover |
| `--accent-subtle` | Selected/active soft surface |
| `--accent-border` | Accent outlines |

A restrained indigo tone is recommended for primary interaction. Do not introduce additional brand accents.

### Semantic status

| Token | Status |
|---|---|
| `--success`, `--success-subtle` | Approved, success, positive build |
| `--warning`, `--warning-subtle` | Pending review, caution |
| `--danger`, `--danger-subtle` | Needs revision, destructive action, failure |
| `--info`, `--info-subtle` | Informational hardware or workspace state |

Status must include icon and text, not only color.

### Semantic usage

- Approved: success
- Pending Review: warning
- Needs Revision: danger
- Primary action: accent
- Gitea external link: success or neutral, not a third brand color
- Code syntax: use one high-contrast monospaced color without making all code green

## 5. Typography

### Families

- UI: Geist Sans
- Code: Geist Mono
- Preserve the existing font families initially to reduce non-breaking visual churn.

### Type scale

| Token | Size | Line height | Use |
|---|---:|---:|---|
| `--text-xs` | 12px | 16px | Compact metadata, badges |
| `--text-sm` | 14px | 20px | Body and controls |
| `--text-base` | 16px | 24px | Primary body |
| `--text-lg` | 18px | 28px | Card titles |
| `--text-xl` | 20px | 28px | Page section titles |
| `--text-2xl` | 24px | 32px | Page title |
| `--text-3xl` | 30px | 36px | Reserved landing/metric emphasis |

### Typography rules

- Use 14px as the minimum interactive/control text size.
- Reserve 12px for badges and non-critical metadata.
- Use semibold/bold only for hierarchy, not for every label.
- Tabular figures can be used for metrics and logs.
- Code lines use 13px by default.

## 6. Spacing Scale

Use a 4px base scale:

| Token | Value |
|---|---:|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--space-10` | 40px |
| `--space-12` | 48px |

Recommended:

- Page padding: 24px desktop, 16px mobile
- Card padding: 20-24px
- Form gap: 16px
- Inline control gap: 8-12px
- List item gap: 8-12px

## 7. Border Radius

| Token | Value | Use |
|---|---:|---|
| `--radius-sm` | 6px | Small badges and heatmap cells |
| `--radius-md` | 8px | Inputs and compact controls |
| `--radius-lg` | 12px | Cards and primary panels |
| `--radius-xl` | 16px | Large login/enrollment surfaces |
| `--radius-full` | 9999px | Status badges and avatars only |

Avoid using fully rounded controls on ordinary buttons.

## 8. Shadows and Effects

Use restrained elevation only:

- `--shadow-sm`: subtle card/control depth
- `--shadow-md`: overlays, AI panel, toast
- `--shadow-focus`: accessible keyboard focus ring

Do not use decorative glows or gradients for primary components. A toast or floating panel may use a small shadow, not a neon-like effect.

## 9. Button System

### Variants

| Variant | Use |
|---|---|
| Primary | Main workflow action |
| Secondary | Alternative safe action |
| Tertiary/ghost | Navigation and low-priority actions |
| Success | Explicit push/create/approve action |
| Danger | Delete and destructive confirmation |

### Sizes

| Size | Height | Horizontal padding |
|---|---:|---:|
| Small | 32px | 12px |
| Medium | 40px | 16px |
| Large | 48px | 20px |

Default controls should be 40px desktop height and have a minimum 44px mobile touch target.

### States

- Default
- Hover
- Active/pressed
- Focus-visible
- Loading
- Disabled
- Destructive

Buttons with icons should use consistent 16px icon sizing and a 8px text gap.

## 10. Form System

### Text fields

- Visible label
- Helper text only when needed
- Placeholder used as example, not as label replacement
- Inline error below field
- `aria-invalid`
- `aria-describedby`
- 40px desktop height
- 44px mobile height

### Textareas

- Match field borders and focus behavior
- Provide resize control policy consistently
- Code areas use monospace tokens

### Selects

- Match text fields
- Include explicit accessible label
- Native behavior preferred unless custom behavior adds clear value

### Upload

- Show selected filename
- Show file type and size when relevant
- Show loading/replacement state
- Reject unsupported files with inline feedback

### Validation

- Validate on submit and blur, as appropriate
- Keep fields mounted to preserve entered values
- Prevent duplicate submissions
- Announce errors with `role="alert"` or live regions

## 11. Navigation System

### Header

- Brand identity at left
- Primary workspace navigation near brand
- AI assistant control clearly separated
- User identity and logout at right
- Mobile: compact menu, user avatar/menu, or two-row layout

### Repository tabs

Use semantic tab patterns:

- Source Code
- Commits
- Deploy & Serial
- Edit / Instructor Evaluation

Tabs should expose:

- `aria-selected`
- Keyboard activation
- Visible active indicator
- Stable route state

### Sidebar

The AI assistant remains a contextual panel, not the primary navigation. It should:

- Have a fixed accessible name
- Announce open/close state
- Trap focus if implemented as an overlay
- Support keyboard close
- Collapse to a drawer on mobile

## 12. Card System

### Standard card

- Neutral surface
- Subtle border
- 12px radius
- 16-20px padding
- Optional title bar

### Repository card

- Use a semantic list item or anchor as the interaction target
- Separate destructive/secondary actions from the full-card click target
- Show repository name, platform, status, owner, file, and update date
- Use one clear open action

### Metric card

- Label first
- Value second
- Optional icon
- Avoid repeated nested shadows

### Code/terminal card

- Canvas 3 surface
- Strong border
- Monospaced text
- Header with filename/status
- Dedicated scroll region
- No all-green text by default

## 13. Status Badge System

Use badges with:

- 12px text
- 16-20px height
- Icon
- Text label
- Semantic color
- Subtle border

Statuses:

- Approved
- Pending Review
- Needs Revision
- Success
- Warning
- Error
- Idle

## 14. Feedback System

### Toast

- Bottom-right desktop
- Top or bottom inset mobile
- Live region
- Success, warning, error, and info variants
- Close control
- 3.5-5 second duration
- No icon-only signaling

### Loading

- Button spinner and label
- Skeleton for initial repository/activity loading
- Inline status for COM scanning
- Progress for hardware actions

### Empty state

- Neutral icon
- Short explanation
- Optional one clear action
- No generic "nothing here" copy

### Error state

- Explain what failed
- Explain whether data may be stale
- Provide retry where possible
- Preserve the user's input

## 15. Icon System

- Use Lucide consistently
- Default icon size: 16px
- Small icon: 14px
- Large feature icon: 20px
- Pair icon with text for primary actions
- Icon-only actions require `aria-label`
- Do not mix filled and outline semantics

## 16. Accessibility Standards

The implementation should target:

- WCAG 2.2 AA
- Keyboard navigation
- Visible focus indicators
- Minimum contrast for normal text
- Text and icon status
- Live status announcements
- Semantic list, tab, form, and dialog structures
- Mobile touch targets of at least 44px

## 17. Implementation Sequence

1. Add CSS token layer
2. Create primitive components
3. Replace login controls
4. Replace dashboard controls/cards
5. Replace repository tabs/details
6. Replace forms and confirmations
7. Replace deployment console states
8. Add route and responsive shell support
