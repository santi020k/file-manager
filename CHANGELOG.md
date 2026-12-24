# Changelog

Every File Manager release, newest first. `quality release version` writes each section from the
change files in `.changeset`, and the GitHub Release uses the same text.

## 1.1.0

### Minor Changes

- Rebuild the demo as an archive of the 2024 technical test. The workspace keeps files, folders, stars, and Trash
  in browser storage, opens with sample files, and needs no account. Import, organize, search, preview, and
  download files in a Lumen 7 interface. Supabase sign-in and the cloud-storage prototype are gone.

- Drop whole folders to import them with their structure. Names that the workspace does not allow are cleaned
  instead of stopping the import.

- Follow the light or dark setting of the device, and give touch screens larger controls.

- Say what went wrong when browser storage is full, blocked, or cannot read a file. The workspace stays as it was.

- Permanently deleting a folder keeps the items that you moved to Trash on their own.

- Explain the archive on a new About page, and add a page for addresses that do not exist.

- Export the site as static HTML and serve it from Cloudflare Workers at file.santi020k.com, with a content
  security policy and other security headers.

- Describe each page for search engines and social apps: titles, descriptions, canonical URLs, Open Graph and X
  tags, structured data, a social card per page, icons, a sitemap, and `robots.txt`.
