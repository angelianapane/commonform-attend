# Licence evaluation

The project uses AGPL-3.0-only for its source release. The package is marked private to prevent accidental publication to the npm registry. Third-party components retain their original licence terms. See the root LICENSE and THIRD_PARTY_NOTICES.md.

| Option | Distribution effect |
| --- | --- |
| MIT | Permissive reuse and redistribution with the copyright and licence notice |
| Apache-2.0 | Permissive reuse with an explicit patent grant and notice and modification requirements |
| AGPL-3.0 | Copyleft sharing terms, including an offer of corresponding source for users interacting over a network with a modified version |

MIT offers the simplest permissive path. Apache-2.0 fits a project seeking express patent terms. AGPL-3.0 fits a project seeking reciprocal source availability for modified hosted versions. Review the implications for employer, vendor and community adopters before choosing.

The lockfile declares MIT for Next.js, React, pg, Luxon and Zod; ISC for lucide-react; and Apache-2.0 for Sharp. Transitive packages include BSD, 0BSD, CC-BY-4.0 browser-compatibility data and LGPL-3.0-or-later native libvips bundles. Playwright uses Apache-2.0. Embedded PostgreSQL and the downloaded database binaries are development tooling. PostgreSQL in Compose is supplied by its upstream image.

Before distributing a bundled image or installer, audit the chosen platform's native binaries and base images, assemble required notices and attribution, and review applicable corresponding-source or relinking obligations. Repeat security and licence checks on changes to the lockfile and image base. This is a dependency inventory and release review, not legal clearance.

Sources: [MIT](https://opensource.org/license/mit), [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), [AGPL-3.0](https://www.gnu.org/licenses/agpl-3.0.html).
