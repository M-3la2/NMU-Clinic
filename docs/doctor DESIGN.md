---
name: Unified Red Modernist
colors:
  surface: '#fff8f7'
  surface-dim: '#f1d3d0'
  surface-bright: '#fff8f7'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fff0ef'
  surface-container: '#ffe9e7'
  surface-container-high: '#ffe2de'
  surface-container-highest: '#f9dcd9'
  on-surface: '#271816'
  on-surface-variant: '#5b403d'
  inverse-surface: '#3e2c2a'
  inverse-on-surface: '#ffedeb'
  outline: '#8f6f6c'
  outline-variant: '#e4beba'
  surface-tint: '#ba1a20'
  primary: '#af101a'
  on-primary: '#ffffff'
  primary-container: '#d32f2f'
  on-primary-container: '#fff2f0'
  inverse-primary: '#ffb3ac'
  secondary: '#5d5f5f'
  on-secondary: '#ffffff'
  secondary-container: '#dcdddd'
  on-secondary-container: '#5f6161'
  tertiary: '#575757'
  on-tertiary: '#ffffff'
  tertiary-container: '#706f6f'
  on-tertiary-container: '#f6f3f3'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdad6'
  primary-fixed-dim: '#ffb3ac'
  on-primary-fixed: '#410003'
  on-primary-fixed-variant: '#930010'
  secondary-fixed: '#e2e2e2'
  secondary-fixed-dim: '#c6c6c7'
  on-secondary-fixed: '#1a1c1c'
  on-secondary-fixed-variant: '#454747'
  tertiary-fixed: '#e5e2e1'
  tertiary-fixed-dim: '#c8c6c5'
  on-tertiary-fixed: '#1b1c1c'
  on-tertiary-fixed-variant: '#474746'
  background: '#fff8f7'
  on-background: '#271816'
  surface-variant: '#f9dcd9'
typography:
  display-lg:
    fontFamily: Rubik
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 52px
  headline-lg:
    fontFamily: Rubik
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-md:
    fontFamily: Rubik
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Rubik
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
  body-lg:
    fontFamily: Rubik
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Rubik
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Rubik
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-sm:
    fontFamily: Rubik
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  headline-lg-mobile:
    fontFamily: Rubik
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  sidebar-width: 280px
  topbar-height: 72px
  container-gap: 24px
  margin-desktop: 32px
  margin-mobile: 16px
  gutter: 20px
---

## Brand & Style

This design system is engineered for high-stakes medical environments where clarity, precision, and trust are paramount. The aesthetic follows a **Modern Corporate** approach, blending the authority of traditional clinical institutions with the efficiency of high-fidelity digital tools. 

The emotional response is one of "structured calm." By utilizing a high-contrast primary red against a canvas of expansive whitespace and soft architectural greys, the interface directs focus toward critical patient data without inducing fatigue. The style is strictly flat to minimize visual noise, relying on subtle borders and logical grouping rather than heavy decorative elements. It is optimized for Right-to-Left (RTL) reading patterns, ensuring the Arabic script feels native to the layout rather than an afterthought.

## Colors

The palette is anchored by **Deep Medical Red**, used purposefully for primary actions, branding accents, and critical indicators. To prevent the red from becoming overwhelming, the system utilizes a "Soft Grey" surface strategy, which provides a neutral stage for data visualization.

- **Primary Red:** Reserved for the most important interactive elements (CTAs) and active states.
- **Charcoal Text:** Pure black is avoided to reduce eye strain; #212121 provides high legibility for both Arabic and Latin characters.
- **Surface Greys:** Multiple tiers of grey distinguish between the background, the sidebar, and card containers.
- **Semantic Colors:** Success and Warning colors are desaturated slightly to maintain harmony with the primary red while remaining distinct for triage and status updates.

## Typography

**Rubik** is the sole typeface for this design system, chosen for its exceptional support of both Arabic and English. Its slightly rounded terminals complement the 8px corner radius used throughout the UI, creating a cohesive visual language.

Arabic script often requires more vertical breathing room than Latin text; therefore, line heights are set more generously (minimum 1.5x for body text). The hierarchy is strictly enforced: Bold weights are used for data labels to ensure clinicians can scan reports quickly, while regular weights are used for longer clinical notes to maximize readability. In the RTL context, text alignment is always right-justified for Arabic, with careful attention to number formatting (Western Arabic numerals) to maintain medical standard consistency.

## Layout & Spacing

The layout utilizes a **Unified Modernist** structure, featuring a persistent right-aligned sidebar (for RTL) and a fixed top navigation bar. This ensures that the primary navigation and user context are always accessible regardless of the scroll depth.

A 12-column fluid grid is employed for the main content area, with a "Round Eight" (8px) spacing rhythm. This 8px base unit governs all margins, paddings, and component dimensions, creating a mathematical rigor that reflects medical precision. 

- **Desktop:** 32px outer margins with a 280px sidebar.
- **Tablet:** Sidebar collapses into a hamburger menu to prioritize content; margins reduce to 24px.
- **Mobile:** Single column layout with 16px margins; data tables become cards for better legibility on small screens.

## Elevation & Depth

This design system favors a **Flat UI with Low-Contrast Outlines** over heavy shadows. Depth is communicated primarily through tonal layering and hair-line borders.

1.  **Level 0 (Background):** The base layer uses `#F5F5F5` to provide a soft, non-reflective canvas.
2.  **Level 1 (Cards/Containers):** Main content surfaces are white (#FFFFFF) with a 1px solid border in `#E0E0E0`. This creates a crisp "cut-out" look.
3.  **Level 2 (Hover/Active):** Elements that are interactable use a very soft, diffused shadow (0px 4px 12px rgba(0,0,0,0.05)) only when triggered, signaling elevation without cluttering the static view.
4.  **Level 3 (Modals/Popovers):** These use a slightly more pronounced shadow and a backdrop blur to isolate the user's attention during critical tasks like prescription confirmation.

## Shapes

The design system is built on the **Round Eight** philosophy. Every container, button, and input field utilizes an 8px (0.5rem) corner radius. This specific level of roundedness is chosen to soften the "institutional" feel of medical software, making it feel modern and approachable while maintaining enough structural rigidity to look professional and organized.

Large layout containers, such as the main dashboard area, also follow this 8px rule, ensuring that when components are nested, the visual language remains consistent. Icons are enclosed in 8px rounded backgrounds for sidebar navigation to maintain the geometric theme.

## Components

### Buttons
Primary buttons are solid `#D32F2F` with white text and 8px rounding. Secondary buttons use a transparent background with a 1px `#D32F2F` border. For destructive actions, the red is paired with high-contrast warnings.

### Cards
Cards are the primary container for patient data. They feature a white background, 1px `#E0E0E0` border, and 8px rounding. Headers within cards should have a subtle bottom border to separate titles from content.

### Input Fields
Inputs are 48px high for touch-readiness, using a soft grey background (#F9FAFB) and an 8px radius. In the RTL layout, labels are right-aligned, and the focus state is a 2px `#D32F2F` stroke.

### Chips & Status Badges
Status indicators (e.g., "Stable," "Critical," "Pending") use a light tinted background of their respective semantic color (e.g., light green for Success) with a high-contrast text color for maximum legibility.

### Sidebar & Top-Bar
The sidebar is the primary anchor. In RTL, it sits on the right. Icons are monochromatic charcoal until hovered, where they transition to the primary red. The top-bar acts as a global utility belt, housing search, notifications, and profile settings in a clean, white-surface container.

### Data Tables
Tables are essential for clinical data. They should be borderless, using alternating row colors (zebra striping) in very light grey to guide the eye across large datasets.