// Optional dependency type shims.
//
// @tucoopjs/core keeps runtime dependencies minimal. Some optional features use
// dynamic imports that may not be installed in all environments.

declare module "ajv/dist/2020.js" {
  const Ajv2020: any;
  export default Ajv2020;
}

declare module "node:fs/promises" {
  export const readFile: any;
}