<p align="center"><img src="./public/assets/logos/document-stack.svg" alt="" width="56" height="56"></p>

<h1 align="center">File Manager</h1>

<p align="center">
  <strong>A browser-local workspace for everyday files.</strong><br>
  A 2024 technical assignment, preserved as a working demo by Santiago Molina.
</p>

<p align="center">
  <a href="https://file.santi020k.com/">Try the live demo</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="https://santi020k.com/">Santiago Molina</a>
</p>

<p align="center">
  <img src="./docs/assets/workspace.png" alt="File Manager showing workspace navigation, compact folders, and a gallery with image and text previews" width="1200">
</p>

## From technical test to archive

I built the original File Manager in March 2024 for a technical test. The prototype explored choosing and moving files across cloud storage services. For the archive, I rebuilt the core workflows around browser storage and used Lumen 6 to update the interface. The demo opens with sample files and needs no account.

[Browse the original prototype](https://github.com/santi020k/file-manager/tree/4412804) · [View the original Figma design](https://www.figma.com/file/MfvkJvYPDB5Hd49JTqhSMy/File-manager)

## What you can try

| Workflow             | Details                                                                                         |
| :------------------- | :---------------------------------------------------------------------------------------------- |
| Import               | Choose files from your device or drop them into the workspace.                                  |
| Organize             | Create nested folders, rename or move items, and star frequently used files.                    |
| Find                 | Search by name, sort files, switch between gallery and list, or open the Starred view.          |
| Preview and download | Preview text and supported raster images, then download the original file when you need a copy. |
| Clean up             | Send files and folders to Trash, restore them, or permanently delete them.                      |

Open the sample guide to test previews, or create a folder and import a file. Refresh the page to see the workspace persist.

## How it works

The Next.js application uses Lumen 6 components and exports static HTML and assets. IndexedDB stores each file alongside its workspace metadata and commits changes atomically. Cloudflare Workers serves the static export at the demo URL. `src/site.ts` describes each page once, and [`@santi020k/og`](https://og.santi020k.com/) turns that into the page metadata, structured data, social cards, and icons.

The workspace is tied to this site and browser profile. Clearing site data removes local files, so download copies of files you need to keep elsewhere.

## Run locally

Requires Node.js 22.18 or later and pnpm, which Corepack or `npm install -g pnpm` provides. `package.json` pins the pnpm version.

```sh
pnpm install
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The workspace opens with sample data and has no required environment variables.

[Quality](https://quality.santi020k.com/) runs every check and the Git hooks. Install the version in `.quality-version`, then install the hooks once:

```sh
curl --proto '=https' --tlsv1.2 -fsSL \
  https://raw.githubusercontent.com/santi020k/quality/v4.5.1/install.sh \
  | sh -s -- santi020k/quality v4.5.1
pnpm hooks:install
```

A checkout that ran the earlier Husky hooks still points Git at them, so run `git config --unset core.hooksPath` before `pnpm hooks:install`.

Commits follow [Conventional Commits](https://www.conventionalcommits.org/). `pnpm commit` writes one with a prompt, and the `commit-msg` hook checks it.

| Command         | Purpose                                                                               |
| :-------------- | :------------------------------------------------------------------------------------ |
| `quality check` | Run the whole gate: lint, spelling, types, tests, the build, and its metadata audit.  |
| `pnpm lint`     | Lint and check formatting with Pawl and Biome.                                        |
| `pnpm lint:fix` | Apply safe fixes and format.                                                          |
| `pnpm check`    | Run TypeScript checks.                                                                |
| `pnpm test`     | Test file operations and their edge cases.                                            |
| `pnpm build`    | Export the workspace to `out/` for static hosting.                                    |
| `pnpm og`       | Regenerate the social cards and icons after changing `src/site.ts` or `og.config.ts`. |

## Deploy

Each push to `main` runs `.github/workflows/deploy.yml`. `quality deploy` deploys the site only when a file it is built from changed since its last successful deployment, so changes to documentation, CI, or tests deploy nothing. It exports the site, deploys it with the checked-in Wrangler configuration, checks that the pages answer and serve the new commit, and records the deployment on GitHub. The workflow needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets of an account authorized for the demo domain.

```sh
quality deploy plan      # What would deploy, and why
quality deploy run       # Deploy from your machine, with Wrangler signed in
```

## Credits

Built by [Santiago Molina](https://santi020k.com/). Icons by [Lucide](https://lucide.dev/).
