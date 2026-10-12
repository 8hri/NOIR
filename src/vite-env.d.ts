/**
 * Ambient type declarations for non-TS assets.
 *
 * Kept intentionally minimal: CSS Modules are the only static asset we import
 * from TypeScript. (No `vite/client` reference here to avoid duplicate
 * ambient module declarations of `*.module.css`.)
 */

declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.css';
