<p align="center"><img src="./public/assets/logos/document-stack.svg" alt="" width="64" height="64"></p>

<h1 align="center">File Manager</h1>

<p align="center"><strong>Organize, preview, and download files in a workspace that stays in your browser.</strong></p>

<p align="center">
  <a href="https://file.santi020k.com/">Live demo</a> ·
  <a href="https://file.santi020k.com/about/">About</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="https://file.santi020k.com/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/workspace-dark.png">
      <img src="./docs/assets/workspace.png" alt="File Manager with folders, and a gallery that previews an image, a table, and a text file" width="1200">
    </picture>
  </a>
</p>

> [!NOTE]
> **This project is archived.** It was a technical test from March 2024. The demo stays online and works without an account, but it gets no new features or support, and it has no successor. My current work is at [santi020k.com](https://santi020k.com/projects/).

## What still works

| Workflow             | Details                                                                                              |
| :------------------- | :--------------------------------------------------------------------------------------------------- |
| Import               | Choose files from your device, or drop files and whole folders onto the page.                        |
| Organize             | Create nested folders, rename or move items, and star the ones you use most.                         |
| Find                 | Search by name, sort, switch between gallery and list, or open the Starred view.                     |
| Preview and download | Read text files and common image formats in the page, and download any file exactly as you added it. |
| Clean up             | Send items to Trash, restore them, or permanently delete them.                                       |

The demo opens with sample files. It works with a keyboard or touch, names its controls for screen readers, and follows the light or dark setting of your device.

## What is gone

The 2024 prototype explored choosing files from cloud storage services and moving them between services. For the archive, I rebuilt it around browser storage, so sign-in and the cloud connections were removed. Nothing you add is uploaded, backed up, or synced.

[Browse the original prototype](https://github.com/santi020k/file-manager/tree/4412804) · [View the original Figma design](https://www.figma.com/file/MfvkJvYPDB5Hd49JTqhSMy/File-manager)

## How it works

- **Storage.** IndexedDB holds each file next to its name, folder, and star. A change saves completely or not at all, and other open tabs update with it. The code is in [`src/lib`](./src/lib).
- **Interface.** Next.js exports static HTML. The controls come from [Lumen UI](https://lumen.santi020k.com/) 7.
- **Hosting.** Cloudflare Workers serves the export with the security headers in [`public/_headers`](./public/_headers).
- **Metadata.** [`src/site.ts`](./src/site.ts) describes each page once. [`@santi020k/og`](https://og.santi020k.com/) turns that into the page metadata, structured data, social cards, and icons.

Your workspace belongs to one site address and browser profile. Clearing site data removes it, so download a copy of any file you need to keep.

## Run locally

You need Node.js 22.18 or later and [pnpm](https://pnpm.io/installation). There are no environment variables to set.

```sh
pnpm install
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

| Command         | Purpose                                                                                  |
| :-------------- | :--------------------------------------------------------------------------------------- |
| `pnpm build`    | Export the site to `out/`.                                                               |
| `pnpm preview`  | Serve `out/` with the production headers at [127.0.0.1:4173](http://127.0.0.1:4173).     |
| `pnpm test`     | Test the file operations.                                                                |
| `pnpm test:e2e` | Test the export in Chromium and WebKit: workflow, storage, accessibility, and layout.    |
| `pnpm check`    | Run TypeScript.                                                                          |
| `pnpm lint:fix` | Apply safe fixes and format with [Pawl](https://pawl.santi020k.com/).                    |
| `pnpm og`       | Regenerate the social cards and icons after a change to `src/site.ts` or `og.config.ts`. |

Run `pnpm test:e2e:install` once to download the browsers for `pnpm test:e2e`.

### Checks and Git hooks

[Quality](https://quality.santi020k.com/) runs every check in one command. Install the version in `.quality-version`, then the hooks:

```sh
curl --proto '=https' --tlsv1.2 -fsSL \
  https://raw.githubusercontent.com/santi020k/quality/v4.5.1/install.sh \
  | sh -s -- santi020k/quality v4.5.1
pnpm hooks:install
quality check
```

A checkout that used the earlier Husky hooks needs `git config --unset core.hooksPath` before `pnpm hooks:install`. Commits follow [Conventional Commits](https://www.conventionalcommits.org/), and `pnpm commit` writes one with a prompt.

## Deploy

A push to `main` runs [`deploy.yml`](./.github/workflows/deploy.yml). It deploys only when a file that the site is built from changed, then checks that the live pages serve the new commit. The workflow needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets.

```sh
quality deploy plan      # What would deploy, and why
quality deploy run       # Deploy from your machine, with Wrangler signed in
```

## Credits

Built by [Santiago Molina](https://santi020k.com/). Icons by [Lucide](https://lucide.dev/).
