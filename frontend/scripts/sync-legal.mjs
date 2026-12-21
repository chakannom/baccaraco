// SPDX-License-Identifier: MIT
import { copyFile, mkdir } from 'node:fs/promises';

const destination = new URL('../src/assets/legal/', import.meta.url);
await mkdir(destination, { recursive: true });
for (const name of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  await copyFile(new URL(`../../${name}`, import.meta.url), new URL(name, destination));
}
