# Design System

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** Complements Convention #10 (RTL logical properties) and Convention #13 (accessibility baseline). This file captures the visual language — the Glassmorphic Dark theme, the neon accents, the base spacing.

---

### Philosophy
**Futuristic Glassmorphic Sonic Ecosystem**  
Dark immersive base with glowing neon accents, frosted glass containers, and premium tactile feel.

### Core Styles
```css
/* Glass effect */
.glass {
  backdrop-filter: blur(12px);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 1rem;
}

/* Neon accents */
--cyan: #00e5ff
--violet: #a855f7
--lime: #84cc16

/* Typography */
font-family: 'Inter', sans-serif;
font-weight: 400-700 (prefer 500-600 for body)
```

### Key Classes
- `.btn-cyan` — Primary action buttons
- `.btn-ghost` — Secondary/cancel buttons
- `.input-glass` — Form inputs with glassmorphism
- `.badge` — Small labels/tags with glow
