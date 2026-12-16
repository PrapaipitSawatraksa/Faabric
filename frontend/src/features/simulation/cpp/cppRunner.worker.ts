import { createCompiler } from '@live-codes/clang-wasm';

type RunRequest = { source: string; input: string; assetsUrl: string };
export type RunnerMessage =
  | { type: 'running' }
  | { type: 'result'; output: string; diagnostics: string; exitCode: number | null; truncated: boolean }
  | { type: 'error'; diagnostic: string };

const outputLimit = 30_000;
let compiler: Awaited<ReturnType<typeof createCompiler>> | undefined;

self.onmessage = async ({ data }: MessageEvent<RunRequest>) => {
  function send(message: RunnerMessage) {
    self.postMessage(message);
  }
  try {
    compiler ??= await createCompiler('cpp', { baseUrl: new URL(data.assetsUrl), std: 'gnu++20' });
    send({ type: 'running' });
    const result = await compiler.run(data.source, data.input);
    const diagnostics = result.errors.join('\n');
    send({
      type: 'result',
      output: result.output.slice(0, outputLimit),
      diagnostics: diagnostics.slice(0, outputLimit),
      truncated: result.output.length > outputLimit || diagnostics.length > outputLimit,
      exitCode: result.exitCode,
    });
  } catch (error) {
    send({ type: 'error', diagnostic: error instanceof Error ? error.message : String(error) });
  }
};
