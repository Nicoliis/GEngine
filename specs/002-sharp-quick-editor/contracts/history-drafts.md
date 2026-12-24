# Contract: Undo history and drafts

**Files**: `editor/history.js`, `editor/drafts.js`

## History

```text
Editor.history.record(label, before: Map<path, doc|null>, after: Map<path, doc|null>)
Editor.history.touched(path)        called by Editor.changed(); edits are committed 600 ms after the last change to that document
Editor.history.undo() -> Change | null
Editor.history.redo() -> Change | null
Editor.history.clear()              when another game is opened
Editor.history.canUndo / canRedo
```

- Documents are stored as `structuredClone`s of the editor's document objects, so restoring one gives byte-identical output.
- After an undo or redo, `app.js` refreshes the list, the problems and the index, opens the affected document, and shows "Undone: <label>" or "Redone: <label>".
- Undo and Redo buttons sit in the header at every width, disabled when there is nothing to undo or redo.
- Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z work when focus is not in a text box.

## Drafts

```text
Editor.drafts.list() -> [Draft]           for the open game, newest first
Editor.drafts.save(draft)                 on every answer of an unfinished flow
Editor.drafts.remove(id)
```

- Drafts are stored under `localStorage["editor-drafts:" + norm(title)]`.
- If storage is unavailable, the editor still works, with a warning that unfinished elements will not survive a reload.
- Drafts are shown under "Unfinished" in the document list: tapping one resumes it, and ✕ discards it after confirmation.
