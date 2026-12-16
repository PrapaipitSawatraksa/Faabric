declare module '@live-codes/clang-wasm' {
  export function createCompiler(language: 'cpp', options: {
    baseUrl: URL;
    std: 'gnu++20';
  }): Promise<{
    run(source: string, input: string): Promise<{
      output: string;
      errors: string[];
      exitCode: number | null;
    }>;
  }>;
}
