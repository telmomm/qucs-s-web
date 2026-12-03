// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Line-driven Octave session for octave-wasm (side module).
//
// The Octave main module (octave-cli.wasm, emscripten-forge build) reads its
// commands from stdin, and a browser worker cannot block on stdin without
// SharedArrayBuffer (no cross-origin isolation on static hosting, ADR-0015).
// This side module drives the interpreter the way Octave's own GUI command
// window does (tree_evaluator::server_loop): it creates the interpreter once,
// installs a push parser, and evaluates each input line with
// interpreter::parse_and_execute(). Incomplete statements (a "for" line
// without its "end") stay in the parser until the next line completes them.
//
// Exported C functions (called from runtime/worker.js through ccall):
//   int qw_octave_init(void)          0 = ready
//   int qw_octave_eval(const char *)  0 = done, 1 = needs more input,
//                                     >= 1000: quit/exit requested
//                                     (1000 + exit status)
//
// Errors are printed to stderr as Octave prints them ("error: ...") and the
// session continues, like an interactive Octave.

#include <octave/oct.h>
#include <octave/interpreter.h>
#include <octave/parse.h>
#include <octave/pt-eval.h>
#include <octave/error.h>
#include <octave/quit.h>

#include <cstdio>
#include <iostream>
#include <memory>
#include <new>
#include <string>

namespace {

octave::interpreter *g_interp = nullptr;

void flush_all()
{
  octave_stdout.flush();
  std::cout.flush();
  std::cerr.flush();
  std::fflush(stdout);
  std::fflush(stderr);
}

void reset_parser(octave::interpreter &interp)
{
  std::shared_ptr<octave::push_parser> parser = interp.get_evaluator().get_parser();
  if (parser)
    parser->reset();
}

} // namespace

extern "C" {

__attribute__((used, visibility("default"))) int qw_octave_init(void)
{
  if (g_interp)
    return 0;
  try
    {
      // No application context: execute() initialises the interpreter,
      // sets up the load path and returns without entering a REPL.
      g_interp = new octave::interpreter();
      g_interp->initialize_history(false);
      g_interp->read_site_files(false);   // like "octave -f"
      g_interp->read_user_files(false);
      g_interp->inhibit_startup_message(true);
      g_interp->interactive(true);         // like "octave -i": keep going after errors
      int status = g_interp->execute();
      if (status != 0)
        {
          flush_all();
          return status;
        }
      g_interp->get_evaluator().set_parser(std::make_shared<octave::push_parser>(*g_interp));
      flush_all();
      return 0;
    }
  catch (const octave::execution_exception &ee)
    {
      if (g_interp)
        g_interp->get_error_system().display_exception(ee);
      flush_all();
      return -2;
    }
  catch (...)
    {
      std::cerr << "error: octave-wasm: interpreter initialisation failed" << std::endl;
      flush_all();
      return -1;
    }
}

__attribute__((used, visibility("default"))) int qw_octave_eval(const char *line)
{
  if (!g_interp)
    return -1;
  octave::interpreter &interp = *g_interp;
  bool incomplete = false;
  int result = 0;
  try
    {
      std::string input(line ? line : "");
      if (input.empty() || input.back() != '\n')
        input += '\n';
      interp.parse_and_execute(input, incomplete);
      result = incomplete ? 1 : 0;
    }
  catch (const octave::exit_exception &xe)
    {
      result = 1000 + xe.exit_status();
    }
  catch (const octave::interrupt_exception &)
    {
      interp.recover_from_exception();
      reset_parser(interp);
    }
  catch (const octave::index_exception &e)
    {
      interp.recover_from_exception();
      reset_parser(interp);
      std::cerr << "error: " << e.message() << std::endl;
    }
  catch (const octave::execution_exception &ee)
    {
      octave::error_system &es = interp.get_error_system();
      es.save_exception(ee);
      es.display_exception(ee);
      interp.recover_from_exception();
      reset_parser(interp);
    }
  catch (const std::bad_alloc &)
    {
      interp.recover_from_exception();
      reset_parser(interp);
      std::cerr << "error: out of memory or dimension too large for Octave's index type"
                << std::endl;
    }
  flush_all();
  return result;
}

} // extern "C"
