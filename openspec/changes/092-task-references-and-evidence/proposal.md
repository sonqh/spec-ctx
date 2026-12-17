# Find the example and the result for one task

## Why

An agent can find the requirement, its scenarios and the files that cite it. The agent still has to search a second checkout for one function. It can also see that a Verify command passed without knowing which scenario ran or what a benchmark measured. Repeating those searches costs time and puts unrelated text in the prompt.

## What Changes

1. Let a maintainer link a requirement to a file in a local checkout at a fixed revision. Keep machine paths local. Resolve only the links that the caller requests.
2. Let the maintainer name a symbol and pin its exact lines. Fit that excerpt into the space left by the task.
3. Accept a small report from a Verify command when the task declares expected scenarios. Attach the observed results to the task evidence.
4. Let the same report carry measurements. Compare them with a declared limit or a matching baseline and show the reason for the verdict.

## Layer and benefit

Layer 1 comes first. On the fixtures in the design, one context call must return the exact linked excerpt. It must keep every local block and read no unrelated source. A later call must show which scenarios ran and how a measurement compared. Layer 2 collects only the results those queries need. ADR-007 and ADR-014 set the boundary.

## Out of scope

This change covers local reads and compact results. Repository discovery, cloning, language parsers, test generation, benchmark execution outside Verify and a new spec grammar stay out of scope. The engine uses Node 22 and its existing dependencies. This plan leaves implementation and release to later commits.
