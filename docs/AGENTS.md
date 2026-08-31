# Feature docs

Path: `docs/features/{bounded-context}/use-cases/{use-case-name}.md`  
Contexts: `auth`, `users`, `incidents`, `notifications`. Only for new use cases (not refactors/bugfixes). Brief (≈ one screen).

## Template

```markdown
# {Title}

## Goal
Who does what and why.

## Flow
Mermaid sequence (UI → controller → domain → port).

## Ports & adapters
Driving / domain / driven (names as in code).

## Errors
Main failure cases.
```
