import "vitest";
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";

declare module "vitest" {
  interface Matchers<R = void, T = unknown>
    extends TestingLibraryMatchers<typeof expect.stringContaining, R> {
    readonly __jestDomBrand?: T;
  }
}
