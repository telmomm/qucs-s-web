# ngspice-wasm JavaScript API

ngspice-wasm runs ngspice the way a desktop program runs it as a child
process: given an argument vector, a working directory and the files in it,
it returns the exit code, the console output and the files that ngspice wrote.
This is the shape that Qucs-S expects (`Ngspice::slotSimulate` writes
`spice4qucs.cir` and `.spiceinit`, starts `ngspice spice4qucs.cir` with
`QProcess`, then parses the output files), so a `QProcess` facade can forward
`start()` to `runBatch()` without changing the upstream netlisting or parsing
code.

There is no interactive console. Requests are plain data, and the engine never
reads from a terminal.

## Files

After `emscripten/build.sh`, `dist/` contains:

| Path | Role |
|------|------|
| `ngspice.mjs`, `ngspice.wasm` | Emscripten module (factory `createNgspiceModule`) |
| `api/ngspice-wasm.mjs` | **Client API** for pages and Node.js (this document) |
| `api/node-worker.mjs` | Node.js adapter for `worker_threads` (loaded automatically) |
| `runtime/worker.mjs` | Module worker script |
| `runtime/engine.mjs` | Engine core: one fresh instance per run (thread-agnostic) |
| `filesystem/workdir.mjs` | Writes inputs, collects outputs |
| `BUILDINFO.json` | Versions, features and checksums of the build |

Serve the whole `dist/` directory as static files. Default URLs are resolved
relative to `api/ngspice-wasm.mjs`, so no configuration is needed when the
layout is kept. No COOP/COEP headers are needed (single-threaded build).

## Quick start

```js
import { NgspiceWasm } from './ngspice-wasm/api/ngspice-wasm.mjs';

const ngspice = new NgspiceWasm();          // nothing is loaded yet
const result = await ngspice.runBatch({
  args: ['spice4qucs.cir'],                 // argv without argv[0]
  cwd: '/home/web_user/QucsWorkspace/spice4qucs',
  files: {
    'spice4qucs.cir': netlistText,          // string or Uint8Array
    '.spiceinit': 'set ngbehavior=ltpsa\n',
    '/qucs-s/share/qucs-s/xspice_cmlib/include/ngspice_mathfunc.inc': mathfunc,
  },
});
result.exitCode;                            // 0 on success
result.output;                              // stdout+stderr, interleaved
result.files['spice4qucs.ac1.plot'];        // Uint8Array (ngspice raw file)
ngspice.terminate();                        // when the app no longer needs it
```

## `new NgspiceWasm(options?)`

| Option | Default | Meaning |
|--------|---------|---------|
| `workerUrl` | `../runtime/worker.mjs` | Worker script URL |
| `moduleUrl` | `../ngspice.mjs` relative to the worker's `runtime/` | Emscripten module URL |
| `wasmUrl` | `../ngspice.wasm` relative to `runtime/` | WebAssembly binary URL |
| `timeoutMs` | `0` (none) | Default time limit per run |
| `createWorker` | `new Worker(url, {type:'module'})`; Node: `worker_threads` | Factory returning an object with `postMessage`, `onmessage`, `onerror`, `terminate` |

The constructor does no work. The worker starts and the module is compiled
(once per worker) on the first `runBatch()` or on `init()`.

## `ngspice.init(): Promise<void>`

Optional. Starts the worker and compiles `ngspice.wasm` now, so that the first
simulation does not pay for it. Rejects with `NgspiceEngineError` if the module
cannot be loaded.

## `ngspice.runBatch(request, options?): Promise<Result>`

Runs ngspice once. Runs are queued and executed one at a time, in call order.

`request`:

| Field | Type | Meaning |
|-------|------|---------|
| `args` | `string[]` | Command-line arguments without the program name, for example `['spice4qucs.cir']` or `['-b', 'spice4qucs.cir']`. At most 64. |
| `cwd` | `string` | Absolute working directory in the virtual file system. Default `/work`. Created if missing. |
| `files` | `{[path]: string \| Uint8Array \| ArrayBuffer}` | Files to create before the run. Relative paths are resolved against `cwd`, absolute paths are used as they are (for example an `.INCLUDE` with an absolute path). Strings are written as UTF-8. Parent directories are created. |

`options`:

| Field | Meaning |
|-------|---------|
| `signal` | `AbortSignal`: aborting it cancels this run (or removes it from the queue) |
| `timeoutMs` | Time limit for this run, overriding the constructor default |

`Result`:

| Field | Type | Meaning |
|-------|------|---------|
| `exitCode` | `number` | ngspice's exit status (`0` success, `1` on errors such as an unparsable netlist or a missing input file) |
| `exitStatus` | `'normal' \| 'crash'` | `'crash'` if the WebAssembly code trapped (abort, out of memory, stack overflow). Then `exitCode` is `1` and `error` holds the message. Mirrors `QProcess::ExitStatus`. |
| `stdout` | `string` | Everything ngspice wrote to stdout |
| `stderr` | `string` | Everything ngspice wrote to stderr |
| `output` | `string` | stdout and stderr interleaved line by line in the order written (what `QProcess::MergedChannels`, used by Qucs-S, would show) |
| `files` | `{[relativePath]: Uint8Array}` | Every regular file under `cwd` (recursively) that was created by the run, or whose content differs from the input. Paths are relative to `cwd`, with `/` separators. Unchanged inputs and files outside `cwd` are not returned. |
| `durationMs` | `number` | Time spent inside ngspice's `main()` |
| `error` | `string?` | Only for `exitStatus === 'crash'` |

Errors (the promise rejects):

| Error | When |
|-------|------|
| `TypeError` | Malformed request (wrong types, relative `cwd`, too many args) |
| `NgspiceCancelledError` | `cancel()` was called or the `signal` was aborted |
| `NgspiceTimeoutError` | The time limit was exceeded (`timeoutMs` property) |
| `NgspiceEngineError` | The module failed to load, the worker died, or the engine was terminated |

A simulation that fails inside ngspice (syntax error, convergence failure,
missing model) **does not reject**: it resolves with a non-zero `exitCode` and
the messages in `stderr`/`output`, exactly like a process would.

## `ngspice.cancel(): void`

Cancels the running job: its promise rejects with `NgspiceCancelledError`.
ngspice's `main()` runs to completion inside the worker and cannot be
interrupted from outside, so cancelling **terminates the worker**. The next
queued job starts on a new worker (the module is compiled again, about 0.1 s
in a desktop browser). Queued jobs are not affected.

## `ngspice.terminate(): void`

Terminates the worker, rejects the running and queued jobs with
`NgspiceEngineError('engine terminated')`, and releases all memory. Later
calls to `runBatch()` reject. Create a new `NgspiceWasm` to start again.

## `runBatch(request, options?)` (module function)

One-shot helper: creates an engine with `options`, runs once and terminates it.

## Semantics that match a desktop process

- **Fresh state for every run.** The compiled `WebAssembly.Module` is reused,
  but every run instantiates it again: new linear memory, new C globals, new
  empty in-memory file system (MEMFS). Nothing from an earlier run (files,
  `set` variables, circuits, plots) is visible to the next one.
- **Batch mode.** stdin is always at end-of-file and is not a terminal. Like
  desktop ngspice under `QProcess` (where stdin is a pipe), ngspice then runs in
  batch mode even without `-b`: the `.control` block is executed, and a netlist
  without `.control` runs its analyses and prints to stdout. Upstream Qucs-S
  starts `ngspice spice4qucs.cir` without `-b`; both forms give the same files
  (tested).
- **`.spiceinit`.** ngspice reads `spinit` (embedded in the module at
  `/ngspice/share/ngspice/scripts/spinit`), then `.spiceinit` from `cwd`
  and from `$HOME` (`/home/web_user`). Pass them in `files`.
- **Environment.** Emscripten's defaults (`HOME=/home/web_user`,
  `USER=web_user`, `PATH=/`, `LANG` from the browser). They cannot be changed
  through the API. ngspice prints numbers with `.` as decimal separator.
- **Output format.** ngspice's own: raw files written by `write` are binary
  unless the netlist does `set filetype=ascii`; `print ... > file` writes text.
  ngspice-wasm does not convert anything (Qucs-S parses these files itself).

## Security

- The request is data only. The API has no console, no `eval`, no
  stdin channel.
- ngspice cannot start host programs:
  - `shell` prints `Error: the 'shell' command is disabled in ngspice-wasm.`
    (patch `0001`);
  - `system()` and `popen()` are replaced at link time
    (`src/bindings/sandbox.c`), which also covers backquote substitution,
    `edit`, `hardcopy`, `gnuplot`, `bug`, and the `unixcom` fallback. This
    matters under Node.js, where Emscripten's `system()` would otherwise call
    `child_process.spawnSync`. In browsers it could never run anything;
  - `fork`, `vfork` and `exec*` always fail in Emscripten.
- File access is confined to the per-run MEMFS. ngspice cannot see the page's
  persistent storage, the host file system (no `NODEFS`/`NODERAWFS`) or
  the network.
- A run can use up to 4 GB of WebAssembly memory and unbounded CPU time.
  Use `timeoutMs` to bound CPU time. Running out of memory ends the run with
  `exitStatus: 'crash'` or, if the worker dies, an `NgspiceEngineError`.

## Worker protocol (internal)

For embedders that drive `runtime/worker.mjs` without the client:

```text
→ {type:'init', moduleUrl?, wasmUrl?}
← {type:'ready'}                         | {type:'init-error', error}
→ {type:'run', id, request}
← {type:'result', id, result}            | {type:'run-error', id, error}
```

`result.files` buffers are transferred, not copied. `error` is
`{name, message, stack}`.

## Using the engine core directly

`runtime/engine.mjs` exports `NgspiceEngine` (`await NgspiceEngine.create({moduleUrl, wasmUrl})`,
then `await engine.runBatch(request)`). It runs on the calling thread and blocks
it for the whole simulation, so use it only inside a worker or in Node.js
tools and tests.

## Why this shape

ngspice also exists as a shared library (`libngspice`, `ngSpice_Init`,
`ngSpice_Command`), which other web ports drive interactively, with
Asyncify and a sleep hack in the command loop (wokwi/ngspice-wasm,
EEcircuit-engine; see [UPSTREAM.md](UPSTREAM.md)). We use the console program in
batch mode instead because:

1. Qucs-S already speaks "process + work directory + output files"; a
   process-shaped API keeps netlisting and result parsing 100 % upstream.
2. No Asyncify: a smaller, faster module, and no re-entrancy in the control
   loop.
3. A fresh instance per run gives the same isolation as a new process, which
   `libngspice` (global state, `reset`/`remcirc`) does not guarantee.
4. Cancellation by terminating the worker is reliable for any analysis;
   `libngspice`'s background thread needs pthreads, which GitHub Pages cannot
   enable (ADR-0015).
