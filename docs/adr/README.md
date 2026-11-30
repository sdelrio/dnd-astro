# Architecture Decision Records

This directory contains Architecture Decision Records (ADRs) for the DnD Companion project.

## Index

| ID | Title | Status | Date |
|----|-------|--------|------|
| 0001 | Icon Component Strategy | accepted | 2026-08-15 |
| 0002 | Import Existing Cloudflare Resources into Terraform | accepted | 2026-09-13 |
| 0003 | Use Cloudflare Workers with Static Assets over Pages | accepted | 2026-09-13 |
| 0004 | Use Only Supported Starlight Markdown Admonitions | accepted | 2026-09-19 |
| 0005 | Table Row Striping Pattern with Transparent Headers | accepted | 2026-09-19 |
| 0006 | Pre-render Character Pages as a Static Dynamic Route | accepted | 2026-09-21 |
| 0007 | Render Mermaid Diagrams with the astro-mermaid Integration | accepted | 2026-09-22 |
| 0008 | Vendor the Impeccable Agent Skill as a Pinned Git Submodule | accepted | 2026-09-26 |
| 0009 | Phone-First Grids and Touch Targets in the Tool Layer | accepted | 2026-09-26 |
| 0010 | Register Alpine Components with `Alpine.data`, Never `window` Globals | accepted | 2026-09-26 |
| 0011 | Give Agents a Headless Browser via a Pinned Local MCP Server | accepted | 2026-09-26 |
| 0012 | Own the Design Review Captures with a Dependency-Free CDP Client | accepted | 2026-09-26 |
| 0013 | Split Browser-Safe Data Out of Build-Side Modules, and Import It Type-Only | accepted | 2026-09-26 |
| 0014 | Tool Abilities Are Ruled Rows, Not Tiles | accepted | 2026-09-27 |
| 0015 | Deliver the Feat Dataset as a Dynamic Import, Not a Static One | accepted | 2026-10-01 |
| 0016 | The Character Card's Sections Sit Behind a Menu, Not One Scrolling Column | accepted | 2026-10-01 |
| 0017 | Medium Is a Glance, So It Carries Languages and Feats and Drops Saving Throws | accepted | 2026-10-03 |
| 0018 | The Card's Section Bar Carries a Seventh Entry, for Spellcasting | accepted | 2026-10-03 |
| 0019 | Self-Host Cinzel so Heading Metrics Are Deterministic | accepted | 2026-10-03 |
| 0020 | Render the Handbook with a Sheet Box, Not With Print CSS | accepted | 2026-10-03 |
| 0021 | Publish the Printed Handbook From the Repository | superseded | 2026-10-04 |
| 0022 | Do Not Publish the Printed Handbook Until the Design Settles | accepted | 2026-10-04 |
| 0023 | The Sheet Is the Page Box | accepted | 2026-10-04 |
| 0024 | A 13px Print Type Scale, and the Generator Owns the Page Breaks | accepted | 2026-10-04 |
| 0025 | Port the Project Plugins to the OpenCode V2 Plugin API | accepted | 2026-10-15 |
| 0026 | Refuse the Late Font Swap, and Let the Browser Keep the Faces | accepted | 2026-11-30 |

## About ADRs

ADRs capture important architectural decisions along with their context and consequences. They are written in [MADR format](https://adr.github.io/madr/) with YAML front matter for machine-parseable metadata.

### Status Values

- `accepted` - Decision is binding and active
- `superseded` - Decision has been replaced by a newer ADR (check `superseded_by` field)
- `deprecated` - Decision is no longer recommended
- `proposed` - Decision is under review

### For Agents

- Only `accepted` ADRs are binding
- Read the index first to find relevant ADRs
- Load specific ADR files as needed for context
- Check `supersedes` / `superseded_by` fields for decision history
