export type UploadAttemptResult = 'ok' | 'retry' | 'fail';

export type UploadStatus = 'enviando' | 'reintentando';

export type UploadPhase = 'confirmando' | 'enviando';

export type UploadJobView = {
  status: UploadStatus;
  phase: UploadPhase;
  label: string;
  startedAt: number;
};

export type UploadSnapshot = Record<string, UploadJobView>;

export type UploadPhaseReporter = (phase: UploadPhase) => void;

type UploadJob = {
  key: string;
  attempts: number;
  status: UploadStatus;
  phase: UploadPhase;
  label: string;
  startedAt: number;
  run: (report: UploadPhaseReporter) => Promise<UploadAttemptResult>;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createRemitoUploadQueue(options?: {
  maxAttempts?: number;
  retryDelayMs?: (attempt: number) => number;
  wait?: (ms: number) => Promise<void>;
  onChange?: (snapshot: UploadSnapshot) => void;
  onGiveUp?: (key: string) => void;
}) {
  const maxAttempts = options?.maxAttempts ?? 5;
  const jobs: UploadJob[] = [];
  let pumping = false;

  const snapshot = (): UploadSnapshot => {
    const next: UploadSnapshot = {};
    for (const job of jobs) {
      next[job.key] = {
        status: job.status,
        phase: job.phase,
        label: job.label,
        startedAt: job.startedAt,
      };
    }
    return next;
  };

  const publish = () => {
    options?.onChange?.(snapshot());
  };

  const pump = async () => {
    if (pumping) {
      return;
    }
    pumping = true;
    try {
      while (jobs.length > 0) {
        const job = jobs[0];
        job.status = job.attempts === 0 ? 'enviando' : 'reintentando';
        job.startedAt = Date.now();
        publish();

        let result: UploadAttemptResult = 'retry';
        const report: UploadPhaseReporter = (phase) => {
          if (job.phase !== phase) {
            job.startedAt = Date.now();
          }
          job.phase = phase;
          publish();
        };
        try {
          result = await job.run(report);
        } catch {
          result = 'retry';
        }

        if (jobs[0] !== job) {
          continue;
        }

        if (result === 'ok' || result === 'fail') {
          jobs.shift();
          publish();
          continue;
        }

        job.attempts += 1;
        if (job.attempts >= maxAttempts) {
          jobs.shift();
          publish();
          options?.onGiveUp?.(job.key);
          continue;
        }

        job.status = 'reintentando';
        publish();
        const delay = options?.retryDelayMs?.(job.attempts) ?? Math.min(30000, 2000 * 2 ** (job.attempts - 1));
        await (options?.wait ?? sleep)(delay);
      }
    } finally {
      pumping = false;
      if (jobs.length > 0) {
        void pump();
      }
    }
  };

  return {
    enqueue(
      key: string,
      run: (report: UploadPhaseReporter) => Promise<UploadAttemptResult>,
      meta?: { label?: string; phase?: UploadPhase },
    ) {
      if (jobs.some((job) => job.key === key)) {
        return false;
      }
      jobs.push({
        key,
        attempts: 0,
        status: 'enviando',
        phase: meta?.phase ?? 'enviando',
        label: meta?.label ?? key,
        startedAt: Date.now(),
        run,
      });
      publish();
      void pump();
      return true;
    },
    has(key: string) {
      return jobs.some((job) => job.key === key);
    },
    snapshot,
  };
}
