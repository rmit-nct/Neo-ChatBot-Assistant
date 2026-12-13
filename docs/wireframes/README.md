# Wireframes (task 2.4)

Low-fidelity UI wireframes for the NEO Chat-Bot Assistant. These are design
artifacts for review and the design freeze, separate from the final UI
screenshots in `docs/screenshots/`.

## Files

| File | What it shows |
| --- | --- |
| `neo-chatbot-wireframe.png` | Full-page chat UI in desktop and mobile. Header with the NCT logo, title, subtitle, theme toggle and Admin button; an empty-state card with the welcome text and four suggested questions; and the message composer with a send button. |

## Notes

- The wireframe is a standalone full-page chat, not a floating widget.
- The implemented chat matches this layout, with one addition: an EN/VI
  language switch next to the theme toggle (bilingual support).
- Suggested questions match task 4.2: "What is NCT?", "Who is on the current
  EB?", "What projects has NCT built?", "What events does the club run?".

## Adding more

Use lowercase kebab-case names and keep the source file if you used
Figma/Excalidraw/draw.io. Suggested names for the remaining screens:

- `chat-conversation.png`, `chat-citations-feedback.png`
- `admin-login.png`, `admin-documents.png`, `admin-eb.png`
- `admin-flags.png`, `admin-dashboard.png`, `admin-rate-limit.png`
