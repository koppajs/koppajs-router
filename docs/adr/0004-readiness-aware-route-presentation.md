# ADR-0004: Readiness-aware route presentation

## Status

Accepted

## Context

A connected custom element may wait for dependencies or hooks before rendering.
Replacing the outlet immediately can paint a blank frame and collapse its layout.

## Decision

Offer an opt-in, framework-neutral readiness callback. Stage the host as a
hidden, inert, out-of-flow child of the final outlet. On readiness, reveal the
same host and remove the previous content before announcing the committed route.
Keep the existing URL timing and synchronous behavior when no adapter is set.

## Consequences

The adapter can wait for Core or other implementations without router coupling.
Staging temporarily connects both trees; global side effects and layout-dependent
mount code require care. URL and presentation are intentionally separate during
preparation or after failure.

## Alternatives considered

- Preload imports or wait for paints: neither can cover asynchronous hooks and
  nested rendering.
- Mount away from the outlet: moving the host can trigger disconnect and
  reconnect, invalidating the prepared state.
