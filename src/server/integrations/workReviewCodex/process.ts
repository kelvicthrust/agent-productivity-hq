import { spawn } from 'node:child_process';
import { childEnvironment } from '../../lib/child-environment.ts';
import {
  WorkReviewWorkerError,
  type WorkReviewWorkerErrorCode,
} from '../../services/work-review/worker-error.ts';

const MAX_STDOUT_BYTES = 512 * 1024;

export type Stop = () => void;
export type Send = (input: string) => void;

export interface CodexProcessOptions {
  program: string;
  args: readonly string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
  timeoutMs: number;
  input?: string;
  protocol?: { start(send: Send): void; line(line: string, send: Send, stop: Stop): void };
}

export interface CodexProcessResult {
  code: number | null;
  stdout: string;
}

/** Runs a bounded child in a separate process group. Never forwards provider stderr to HQ. */
export function runCodexProcess(options: CodexProcessOptions): Promise<CodexProcessResult> {
  const { program, args, cwd, env, signal, timeoutMs, input, protocol } = options;
  if (signal.aborted) return Promise.reject(new WorkReviewWorkerError('cancelled'));

  return new Promise((resolve, reject) => {
    const child = spawn(program, [...args], {
      cwd,
      env: childEnvironment(env),
      detached: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const chunks: Buffer[] = [];
    let remaining = MAX_STDOUT_BYTES;
    let pending = '';
    let stopping = false;
    let failure: WorkReviewWorkerError | undefined;

    function stop(
      code?: WorkReviewWorkerErrorCode,
      outputIssue?: WorkReviewWorkerError['outputIssue'],
    ) {
      if (code) failure ??= new WorkReviewWorkerError(code, outputIssue);
      if (stopping) return;
      stopping = true;
      child.stdin.destroy();
      if (child.pid !== undefined) {
        try {
          // The model must not leave any of the CLI's child processes running.
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          child.kill('SIGKILL');
        }
      }
    }

    const cancel = () => stop('cancelled');
    const timer = setTimeout(() => stop('timeout'), timeoutMs);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();

    const send = (value: string) => {
      if (!stopping) child.stdin.write(value);
    };

    child.stdout.on('data', (chunk: Buffer) => {
      if (stopping) return;
      remaining -= chunk.byteLength;
      if (remaining < 0) {
        stop('invalid_output', 'response_size');
        return;
      }
      if (!protocol) {
        chunks.push(chunk);
        return;
      }
      try {
        pending += decoder.decode(chunk, { stream: true });
        for (
          let newline = pending.indexOf('\n');
          newline >= 0 && !stopping;
          newline = pending.indexOf('\n')
        ) {
          const line = pending.slice(0, newline);
          pending = pending.slice(newline + 1);
          protocol.line(line, send, stop);
        }
      } catch {
        stop('invalid_output', 'codex_protocol');
      }
    });
    child.stdout.on('error', () => stop('unavailable'));
    child.stdin.on('error', () => stop('unavailable'));
    child.once('error', () => stop('unavailable'));
    child.once('close', (code) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      if (failure !== undefined) {
        reject(failure);
        return;
      }
      try {
        resolve({ code, stdout: decoder.decode(Buffer.concat(chunks)) });
      } catch {
        reject(new WorkReviewWorkerError('invalid_output', 'codex_encoding'));
      }
    });

    if (protocol) protocol.start(send);
    else child.stdin.end(input);
  });
}
