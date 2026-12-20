# Alchemania: A Grimoire of Forbidden Discoveries

A browser-based dark-fantasy discovery game. You are an apprentice witch who has found an ancient grimoire. Starting with **Fire, Water, Earth and Air**, combine elements to uncover all **100 entries**: ingredients, materials, celestial forces, arcane workings, artifacts, supernatural phenomena and **20 summonable entities** (benevolent, neutral and malevolent).

## Running it

```bash
npm install
npm run dev        # development server
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm test           # unit, content-validation and full-playthrough tests
npm run e2e        # browser smoke test (needs `npm run preview` running)
```

The production build is static and can be hosted anywhere. After the first visit, a service worker caches the whole game, so it also loads and plays offline.

## How to play

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Add an element | Click/tap it in the collection, or drag it onto the canvas | Enter on a collection tile |
| Combine | Drop one element onto another, or tap one then the other | Arrow keys to focus, Enter on the first, Enter on the second |
| Duplicate | Double-click / double-tap | D |
| Remove | Drag to the **Banish** circle | Delete |
| Move | Drag | Shift + Arrow keys |
| Undo last combination or clear | Undo button | Ctrl/⌘ + Z |
| Grimoire / Hint / Search | Top bar | G / H / / |

Discoveries are permanent: undo restores the workspace, not your knowledge. Hints reveal one ingredient, then both, of a recipe you can already make. They never name the result.

## Architecture

```
src/
  game/
    data/            elements.json (100 entries), recipes.json (203 recipes), types
    engine/          pure TypeScript, no React or Phaser
      RecipeEngine        Map lookup on sorted keys; order-independent; any arity
      DiscoveryEngine     first-discovery tracking and history
      SummoningEngine     entity profiles, alignments, summoning events
      ProgressionEngine   category progress, achievements, hints
      WorkspaceModel      canvas items and undo stack
      validateContent     conflicts, duplicates, unknown ids, reachability
    GameController.ts     single source of truth; events + snapshots
    scenes/ objects/      Phaser: BootScene (rasterises icons), GameScene, ElementObject
    art/                  original SVG glyphs and frames for every element
  components/        React UI (inventory, Grimoire, modals, settings…)
  services/          PersistenceService (IndexedDB), CloudSync stub, AudioService
  hooks/             useGameProgress (useSyncExternalStore over the controller)
```

- **Engine independence.** Phaser only renders the controller's workspace model and forwards input. React subscribes to snapshots. The game rules live in `src/game/engine` and run in Node tests without a browser.
- **Persistence.** `PersistenceService` saves discoveries, history, workspace positions, settings, stats, hints and achievements to IndexedDB, falling back to localStorage or memory. Saves are debounced and flushed when the page is hidden.
- **Cloud saves later.** Implement `CloudSyncProvider` (see `src/services/CloudSync.ts` for a Firestore outline) and pass it to `PersistenceService`. The engine does not change.
- **Art and sound.** Every illustration is an original, hand-built SVG glyph in a frame that varies by category. Entities get alignment treatments: a luminous halo for benevolent, a thorned crimson ring for malevolent, a misted ring for neutral. Sounds are synthesised with the Web Audio API, so there are no asset files to download or lose.
- **Accessibility.** The canvas can be played entirely by keyboard, with screen-reader announcements. Dialogs trap focus, and the motion setting follows `prefers-reduced-motion` unless you override it.

## Content notes

The registry is exactly 8 Primal, 14 Nature, 12 Materials, 10 Celestial, 14 Arcane, 20 Entities, 12 Artifacts and 10 Phenomena. `npm test` proves every one of the 96 locked entries can be reached from the four starters, and replays the whole game to confirm each discovery is announced exactly once.

Some example recipes in the original brief produce items that are not among the 100 entries (Steam, Mud, Mist, Smoke, Moonwater, Cursed Relic, Skeleton). To keep the count at exactly 100, they were adapted:

| Brief | In the game |
| --- | --- |
| Fire + Water = Steam | Fire + Water = Energy |
| Earth + Water = Mud | Earth + Water = Life |
| Fire + Air = Smoke | Fire + Air = Energy |
| Air + Water = Mist | no recipe |
| Moonlight + Water = Moonwater; Moonwater + Ritual = Spirit | Moonlight + Ritual = Spirit |
| Bone + Rune = Cursed Relic | Bone + Rune = Curse |
| Bone + Darkness = Skeleton | Bone + Curse = Bone Revenant |

All other example recipes are implemented as written.
