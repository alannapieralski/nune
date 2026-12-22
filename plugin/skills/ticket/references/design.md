# Design

Read this when the ticket has a Figma link. Open every Figma link on the ticket, not only the first.

1. **Screenshot first** (`get_screenshot`): layout and overall look.
2. **Find real layers** (`get_metadata`). Text layers mean you can read values. A frame of vectors or one image is flattened artwork: use screenshots only, and never call `get_design_context` on it.
3. **Read values from small nodes** (`get_design_context` on a text layer or one component, never a page frame), once per breakpoint frame.

Never estimate a size, weight or colour from a screenshot. If no text layer gives it, say it is unknown and ask. In the brief, write each value with its breakpoint and node link.
