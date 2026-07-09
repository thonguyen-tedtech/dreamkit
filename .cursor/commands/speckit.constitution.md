---
description: Create or update the project constitution from interactive or provided principle inputs, ensuring all dependent templates stay in sync.
handoffs:
  - label: Build Specification
    agent: speckit.specify
    prompt: Implement the feature specification based on the updated constitution. I want to build...
---

See `.specify/templates/commands/constitution.md` in the GitHub spec-kit repository for full execution workflow.

Load and update `.specify/memory/constitution.md` based on user input.

User input:

```text
$ARGUMENTS
```
