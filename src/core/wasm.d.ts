declare module "*/economies.mjs" {
  export default function load(): Promise<import("./engine.ts").Bindings>;
}
