# Chaek desktop design

Direction: a lightweight, Linear-inspired reading workspace without the generic AI SaaS formula. A green-black sidebar and a single spruce accent identify the product; cool neutral surfaces keep the library and reader quiet. The interface is English-only and book content remains unchanged.

- Core tokens: accent `#177c68`; accent hover `#0f624f`; accent soft `#e7f3ef`; sidebar `#101714`; workspace `#f7f8f7`; surface `#ffffff`; primary text `#242a27`; muted text `#71717c`; separators `#e0e6e3`; control boundaries `#89968f`.
- Typography: native system sans with Segoe UI on Windows and platform fonts elsewhere. Use 13px controls, 12px metadata and a 30px library heading. Use tabular numerals for changing counters rather than another font family.
- Library: 232px dark sidebar, compact Lucide navigation, a solid spruce selected state, a clear search field and responsive open cover shelves. Do not enclose books in cards. Use whitespace and separators for grouping, real EPUB/PDF cover artwork and restrained cover shadows; list view uses flat rows rather than floating tiles.
- Reading: neutral page themes remain independent of the product accent. Use a 54px toolbar, centered title, generous content margins, a 44px progress row and a 64px narration bar. Spruce is reserved for interactive state and playback controls.
- Controls: Lucide line icons at 18px with a 1.7px stroke. Use 6-10px corner radii, explicit hover/focus states and short 160ms transitions. No decorative badges, gradients or artificial dashboard metrics.
- Accessibility: keep visible keyboard focus, accessible control names, reduced-motion support and native Windows/macOS window controls. Do not imitate macOS traffic lights on Windows.
- Korean content: preserve Unicode text and EPUB structure, use explicit Korean serif/sans fallbacks inside the EPUB iframe, and verify EPUB/PDF rendering, search, position persistence and mixed-script content with synthetic books.
- Overlay: frameless, transparent and always on top, with adjustable text, outline, background, line count, alignment and mouse lock. Product styling must not reduce subtitle readability.
- Application icon: green-black rounded square, a spruce vertical block and a white/mint open-book mark. The SVG in `icon.svg` is canonical; `desktop/icon.png` is generated from it.

## Anti-slop review

The design review separates subjective sameness from testable usability. Aesthetic checks draw on current criticism of generated interfaces; accessibility checks use WCAG 2.2 and platform guidance. No motif is treated as proof of AI authorship.

- No purple-blue gradient, cream/rust editorial template, glassmorphism or colored glow.
- No enclosing book cards, nested feature cards, decorative badges, hero eyebrow, fake metrics or oversized marketing hero in the reading workspace.
- No generic Inter-led template typography. One native UI family is used; book typography remains independently adjustable.
- No hover lift, left-edge decorative state stripe or idle decorative animation. Motion is reserved for meaningful page transitions and honors reduced motion.
- Text and control boundaries are checked numerically; menus, dialogs and focus states are checked in the actual Electron surface.
- Copy describes concrete reading and sync behavior without promotional claims. Existing status messages remain functional rather than decorative.
