# LinkedIn Posting

LinkedIn Posting lets users compose, save drafts, schedule, publish, and manage posts from Business Portal using their connected LinkedIn account.

## Access

- **LinkedIn Posts** is available directly from the left sidebar via **LinkedIn Posts** in `WorkspaceShell.tsx`, linking to `/integrations/linkedin#posts`.
- The posts composer and queue remain on the LinkedIn integration page at `/integrations/linkedin`, with the `#posts` anchor for direct navigation and scrolling.
- The legacy `/linkedin-studio` route redirects to `/integrations/linkedin#posts`.

## Features

- Compose posts and save drafts.
- Schedule posts for a chosen date and time.
- Publish posts immediately when LinkedIn publishing is enabled.
- Review, filter, edit, retry, cancel schedules, and delete post records.
- Show connected-account and OAuth publishing permission status.
