/* The editor's visual elements: editor/elements/<name>.html, one for each name below, loaded in this order (their
   styles apply in this order too). Adding an element is its file plus one line here. The editor page and the test
   page both load this list (specs/005-editor-html-elements, FR-009). */
Editor.ELEMENTS = [
  /* shared controls and fields */
  "controls/row", "controls/input", "controls/area", "controls/select", "controls/button", "controls/raw-value",
  "controls/names", "controls/chips", "controls/condition", "controls/pair", "controls/note",
  "fields/sentence", "fields/field", "fields/number", "fields/name-picker", "fields/amount", "fields/lines",
  "seekers/seeker",
  /* the page around the views */
  "shell/doc-entry", "shell/folder", "shell/document-list", "shell/stat-names", "shell/tabs", "shell/problems",
  "shell/play-frame", "shell/download",
  /* the views of a document */
  "views/text", "views/list", "views/card", "views/map", "views/header",
  "views/amounts", "views/step-detail", "views/effects", "views/action", "views/action-list", "views/actions",
  /* the pop-up stack and its construction screens */
  "popups/stack", "popups/choices", "popups/text-box", "popups/new-remembered", "popups/calc-group", "popups/calculation",
  "popups/row-tools", "popups/check-row", "popups/condition-group", "popups/condition",
  "popups/steps", "popups/steps-text", "popups/branch", "popups/locked-entry", "popups/amount-variable",
  /* quick flows */
  "flows/choose", "flows/pick-many", "flows/number", "flows/name-step", "flows/actions-step", "flows/scene-choices",
  "flows/stat-limits", "flows/list-lines", "flows/frame",
];
