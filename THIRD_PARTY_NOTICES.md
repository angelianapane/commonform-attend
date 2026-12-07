# Third-party notices

Commonform Attend includes or uses the following third-party components. Their copyright holders and original licence terms apply. The lockfile inventory records all resolved versions, including platform-specific and development-only packages. [Dependency inventory](docs/release/dependency-licenses.tsv)

| Components | Declared terms |
| --- | --- |
| Next.js, React, Luxon, PostgreSQL client and Zod | MIT |
| Lucide React | ISC |
| Sharp | Apache-2.0 |
| Platform-specific libvips packages | LGPL-3.0-or-later or a joint platform expression |
| caniuse-lite | CC-BY-4.0 |
| Additional JavaScript transitive dependencies | MIT, ISC, 0BSD, BSD-3-Clause and Apache-2.0 |
| Build, test and platform tools | See the version-specific inventory, including the embedded PostgreSQL wrapper and platform packages |

## Upstream notices

- Next.js bundles portions of other packages under `next/dist/compiled`. Keep the notices from the exact published Next.js package, including notices inside this directory, with any distributed build. [Next.js source](https://github.com/vercel/next.js)
- Lucide's licence identifies the Lucide and Feather contributors. Retain that notice when distributing the icons in the application. [Lucide licence](https://github.com/lucide-icons/lucide/blob/main/LICENSE)
- The browser-compatibility data comes from Can I Use and its contributors. Preserve attribution and the licence, and identify modifications if redistributing modified data. [caniuse-lite source](https://github.com/browserslist/caniuse-lite) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- The Sharp prebuilt libraries use libvips and other native components. Preserve the binary bundle’s third-party notices and review how to supply source, linking accommodations and any required installation information for the exact platform. [Sharp binary packaging and notices](https://github.com/lovell/sharp-libvips/blob/main/THIRD-PARTY-NOTICES.md)
- PostgreSQL, Node.js and Debian base images have their own notices. Retain applicable notices and review the exact image digests and OS package contents before distributing a prebuilt container. [PostgreSQL licence](https://www.postgresql.org/about/licence/) · [Node.js licence](https://github.com/nodejs/node/blob/main/LICENSE)

The proposed alpha distributes the repository as **source**. Local installation resolves dependency packages from their upstream sources. Keep bundled executables and images out of release assets until their platform-specific notices, corresponding source and other distribution obligations have been reviewed. This inventory uses published package metadata and is not a legal opinion.
