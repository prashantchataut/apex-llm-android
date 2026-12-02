import type { MeshProvider } from "@/services/apexCloudMesh";

/**
 * Public build: the built-in keyless provider registry is not part of the open source tree.
 * Official builds overlay the real registry at CI time. Add your own endpoints from /admin (mesh.json) or use BYOK.
 */
export const PRIVATE_PROVIDERS: MeshProvider[] = [];
